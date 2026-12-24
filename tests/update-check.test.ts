import { print } from "ziran";
import {
  appVersion,
  appcastUrl,
  availableUpdate,
  compareVersions,
  parseAppcast,
  resetUpdates,
  setUpdateChannel,
  setUpdateTransport,
  updateDue,
  updateChannel,
  updateFrame,
  updateStatus,
  type UpdateTransport
} from "../src/profile/update";

function check(condition: boolean, message: string): void {
  if (!condition) {
    throw message;
  }
}

// Versions compare segment by segment as numbers, never as text.
check(compareVersions("2.10.0", "2.9.9") === 1, "Numeric segments beat text order");
check(compareVersions("2.3.3", "2.3.3") === 0, "Equal versions stay equal");
check(compareVersions("2.3", "2.3.0") === 0, "Missing segments count as zero");
check(compareVersions("2.3.2", "2.3.10") === -1, "Ten comes after two");
check(compareVersions("broken", "2.0.0") === 0, "Damaged input never invents an update");

// The appcast must be a JSON object with a numeric dotted version.
check(parseAppcast('{"version":"2.4.0","date":"x","notes":"n"}') === "2.4.0", "A valid appcast parses");
check(parseAppcast("not json") === undefined, "Broken JSON is malformed");
check(parseAppcast("[]") === undefined, "An array is malformed");
check(parseAppcast('{"date":"x"}') === undefined, "A missing version is malformed");
check(parseAppcast('{"version":"2.x"}') === undefined, "A non-numeric version is malformed");
check(parseAppcast('{"version":"2..0"}') === undefined, "An empty segment is malformed");

// Google Play, F-Droid, unknown stores and the web show only the version.
check(updateChannel("direct", undefined, true) === "store", "The web never checks, even on a direct build");
check(updateChannel("direct", undefined) === "direct", "Desktop direct installs check");
check(updateChannel("direct", "sideload") === "direct", "Android sideloads check");
check(updateChannel("direct", "com.android.packageinstaller") === "direct", "Package installer is direct");
check(updateChannel("direct", "org.fdroid.fdroid") === "store", "An F-Droid frame never checks");
check(updateChannel("fdroid", undefined) === "store", "F-Droid builds never check");
check(updateChannel("gplay", "com.android.vending") === "store", "Google Play builds never check");
check(updateChannel("unknown", undefined) === "store", "Unknown stores never check");
check(updateChannel("direct", "com.other.store") === "store", "Unknown Android stores never check");

// A scriptable transport drives the daily gate without a network.
let startedRequests = 0;
function requestsMade(): number {
  return startedRequests;
}
let queue: Array<
  | { state: "pending" }
  | { state: "done"; status: number; body: string }
  | { state: "error" }
> = [];
let stored = "";
const transport: UpdateTransport = {
  start: ({ url }) => {
    check(url === appcastUrl, "The check only reads the published appcast");
    startedRequests++;
    return 1;
  },
  poll: () => {
    const next = queue.shift();
    return next === undefined ? { state: "pending" } : next;
  },
  cancel: () => {},
  read: () => stored,
  write: (value) => {
    stored = value;
  }
};
setUpdateTransport(transport);

function scenario(
  body: string,
  status: number,
  expected: string,
  again: boolean
): void {
  setUpdateChannel("direct");
  startedRequests = 0;
  stored = "";
  queue = [{ state: "pending" }, { state: "done", status, body }];
  updateFrame(1000);
  check(requestsMade() === 1, "The first frame inside a day starts one request");
  updateFrame(1000);
  check(requestsMade() === 1, "Polling waits for its deadline");
  updateFrame(1001);
  updateFrame(1002);
  check(updateStatus() === expected, "Expected " + expected + " for " + body);
  for (let now = 1003; now < 1000 + 86400; now += 10000) {
    updateFrame(now);
  }
  check(requestsMade() === 1, "At most one request happens in 24 hours");
  updateFrame(1000 + 86400);
  check(
    requestsMade() === (again ? 2 : 1),
    again ? "The next day checks again" : "A pending notice pauses daily checks"
  );
}

scenario('{"version":"9.0.0"}', 200, "available", false);
check(availableUpdate() === "9.0.0", "The newer version is reported");
scenario('{"version":"' + appVersion + '"}', 200, "current", true);
scenario('{"version":"1.0.0"}', 200, "current", true);
scenario("{broken", 200, "malformed", true);
scenario("anything", 404, "unreachable", true);

// A transport error is unreachable, not an update.
setUpdateChannel("direct");
startedRequests = 0;
stored = "";
queue = [{ state: "pending" }, { state: "error" }];
updateFrame(1000);
updateFrame(1001);
updateFrame(1002);
check(updateStatus() === "unreachable", "A transport error stays unreachable");

// A stored timestamp survives a restart inside the same day.
setUpdateChannel("direct");
startedRequests = 0;
stored = JSON.stringify({ lastUnix: 5000 });
queue = [{ state: "done", status: 200, body: '{"version":"1.0.0"}' }];
updateFrame(6000);
check(requestsMade() === 0, "A restart keeps the daily gate");
updateFrame(5000 + 86400);
check(requestsMade() === 1, "The day after a restart checks again");

// A failed start counts as the day's check instead of retrying in a loop.
setUpdateChannel("direct");
startedRequests = 0;
stored = "";
const failing = transport.start;
transport.start = () => {
  startedRequests++;
  return undefined;
};
for (let now = 0; now < 100; now++) {
  updateFrame(now);
}
check(
  requestsMade() === 1 && updateStatus() === "unreachable",
  "A failed start waits for the next day"
);
transport.start = failing;

// Store builds never send a request.
setUpdateChannel("store");
startedRequests = 0;
for (let now = 0; now < 200000; now += 10000) {
  updateFrame(now);
}
check(requestsMade() === 0, "Store builds never check");

// Wake times are deltas from the frame clock, because that clock restarts
// with the process; the gate itself keeps persistent Unix seconds.
setUpdateChannel("direct");
check(updateDue(10000, 500000) === 10100, "An uninitialized check wakes soon");
setUpdateChannel("store");
updateFrame(1000);
check(updateDue(10000, 500000) === Infinity, "A store build never wakes the check");
stored = JSON.stringify({ lastUnix: 1000 });
setUpdateChannel("direct");
updateFrame(2000);
check(
  updateDue(10000, 2000) === 10000 + 85400 * 1000,
  "An idle check wakes at its stored next day"
);
stored = "";
queue = [{ state: "pending" }, { state: "done", status: 200, body: '{"version":"9.0.0"}' }];
setUpdateChannel("direct");
updateFrame(5000);
check(updateDue(10000, 5000) === 11000, "A running check wakes at its poll deadline");
updateFrame(5001);
updateFrame(5002);
check(
  updateDue(10000, 5001) === Infinity && updateStatus() === "available",
  "A visible update stops waking the check"
);

print(
  "PASS update check: versions, appcast parsing, editions, daily gate, restart, failures"
);

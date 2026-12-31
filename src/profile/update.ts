// Version display and the daily update check. Store builds and the web page
// show only the version; direct installs and desktop check once per day.
import { Platform } from "react-native";
import { signal } from "ziran";
import { readData, writeData } from "ziran";
import { now } from "ziran/time/time";
import { service } from "ziran/host/host";
import { start, poll, cancel, type Request, type Result } from "ziran/http/text";
import version from "../version.txt";
import { localDistribution } from "./distribution";
import { route } from "../navigation/releases";

export const appcastUrl =
  "https://github.com/waozixyz/breeze/releases/latest/download/appcast.json";
export const releaseUrl = "https://github.com/waozixyz/breeze/releases/latest";
export const appVersion: string = version.trim();

const daySeconds = 86400;
const record = "update-check";

export type UpdateChannel = "direct" | "store";
export type UpdateStatus =
  | "idle"
  | "checking"
  | "current"
  | "available"
  | "unreachable"
  | "malformed";

const updateChanged = signal(0);

// Compare dotted versions segment by segment as numbers, so 2.10.0 beats
// 2.9.9. Damaged input compares equal instead of inventing an update.
export function compareVersions(left: string, right: string): number {
  const first = left.split(".");
  const second = right.split(".");
  const length = Math.max(first.length, second.length);
  for (let index = 0; index < length; index++) {
    const a = Number(first[index] ?? 0);
    const b = Number(second[index] ?? 0);
    if (!Number.isFinite(a) || !Number.isFinite(b)) {
      return 0;
    }
    if (a > b) return 1;
    if (a < b) return -1;
  }
  return 0;
}

/** Strict appcast body: a JSON object with a numeric dotted version. */
export function parseAppcast(text: string): string | undefined {
  try {
    const value = JSON.parse(text) as { version?: unknown } | null;
    const candidate = value?.version;
    return typeof candidate === "string" && /^\d+(\.\d+)*$/.test(candidate)
      ? candidate
      : undefined;
  } catch {
    return undefined;
  }
}

/** Google Play, F-Droid, unknown stores and the web only show the version. */
export function updateChannel(
  edition: string,
  source: string | undefined,
  web = false
): UpdateChannel {
  if (web || edition !== "direct") {
    return "store";
  }
  if (source === undefined) {
    return "direct"; // Desktop builds have no installer provider.
  }
  return route(source) === "direct" ? "direct" : "store";
}

function installerSource(): string | undefined {
  try {
    return service("breeze-installer")("source");
  } catch {
    return undefined;
  }
}

export function localUpdateChannel(): UpdateChannel {
  return updateChannel(localDistribution().edition, installerSource(), Platform.OS === "web");
}

// The request seam is injectable so the daily gate and result handling are
// testable without a network. The default sends nothing about person or device.
export type UpdateTransport = {
  start: (input: { url: string }) => number | undefined;
  poll: (
    id: number
  ) =>
    | { state: "pending" }
    | { state: "done"; status: number; body: string }
    | { state: "cancelled" }
    | { state: "error" };
  cancel: (id: number) => void;
  read: () => string;
  write: (value: string) => void;
};

const httpTransport: UpdateTransport = {
  start: ({ url }) => {
    const request: Request = {
      url,
      headers: [],
      timeout: 15000,
      maxBytes: 65536,
      method: "GET",
      body: ""
    };
    const result = start(request);
    return result.state === "started" ? result.id : undefined;
  },
  poll: (id) => {
    const result: Result = poll(id);
    if (result.state === "done") {
      return { state: "done", status: result.status, body: result.body };
    }
    if (result.state === "pending") {
      return { state: "pending" };
    }
    if (result.state === "cancelled") {
      return { state: "cancelled" };
    }
    return { state: "error" };
  },
  cancel: (id) => {
    cancel(id);
  },
  read: () => readData("breeze", record, ""),
  write: (value) => {
    writeData("breeze", record, value);
  }
};

let transport = httpTransport;

/** Test seam: replace the network and the persisted timestamp. */
export function setUpdateTransport(value: UpdateTransport): void {
  transport = value;
}

let forced: UpdateChannel | undefined;

/** Test seam: decide the distribution channel instead of the live services. */
export function setUpdateChannel(value: UpdateChannel): void {
  forced = value;
  resetUpdates();
}

let channel: UpdateChannel | undefined;
let last = -1;
let request: number | undefined;
let nextPoll = 0;
let status: UpdateStatus = "idle";
let available: string | undefined;

/** Test seam: forget the session state and the persisted timestamp. */
export function resetUpdates(): void {
  channel = undefined;
  last = -1;
  request = undefined;
  nextPoll = 0;
  status = "idle";
  available = undefined;
}

function restore(): void {
  try {
    const value = JSON.parse(transport.read()) as { lastUnix?: unknown } | null;
    const saved = value?.lastUnix;
    last = typeof saved === "number" && Number.isInteger(saved) && saved >= 0 ? saved : -1;
  } catch {
    last = -1;
  }
}

export function updateStatus(): UpdateStatus {
  updateChanged.value;
  return status;
}

/** The newer version from the appcast, when one is available. */
export function availableUpdate(): string | undefined {
  updateChanged.value;
  return available;
}

function finish(result: {
  state: "done" | "cancelled" | "error" | "pending";
  status?: number;
  body?: string;
}): void {
  request = undefined;
  if (result.state === "done" && result.status === 200 && result.body !== undefined) {
    const version = parseAppcast(result.body);
    if (version === undefined) {
      status = "malformed";
    } else if (compareVersions(version, appVersion) > 0) {
      status = "available";
      available = version;
    } else {
      status = "current";
    }
  } else {
    status = "unreachable";
  }
  updateChanged.value++;
}

/** Drive the at-most-daily check; safe to call every frame. */
export function updateFrame(now: number): void {
  if (channel === undefined) {
    channel = forced ?? localUpdateChannel();
    restore();
  }
  if (channel !== "direct") {
    return;
  }
  if (request !== undefined) {
    if (now < nextPoll) {
      return;
    }
    nextPoll = now + 1;
    const result = transport.poll(request);
    if (result.state === "pending") {
      return;
    }
    finish(result);
    return;
  }
  if (status === "available" || (last >= 0 && now - last < daySeconds)) {
    return;
  }
  const started = transport.start({ url: appcastUrl });
  // A failed start still counts as today's check so it cannot retry in a loop.
  last = now;
  transport.write(JSON.stringify({ lastUnix: last }));
  if (started === undefined) {
    status = "unreachable";
    updateChanged.value++;
    return;
  }
  request = started;
  status = "checking";
  nextPoll = now + 1;
  updateChanged.value++;
}

/** When the shell should wake this check again. The result is a delta from
    the frame scheduler's own milliseconds, so it works with a clock that
    restarts with the process; the gate itself uses persistent Unix seconds. */
export function updateDue(timeMs: number, seconds: number = now()): number {
  if (channel === undefined) {
    return timeMs + 100;
  }
  if (channel !== "direct") {
    return Infinity;
  }
  if (request !== undefined) {
    return timeMs + Math.max(0, nextPoll - seconds) * 1000;
  }
  if (status === "available") {
    return Infinity;
  }
  if (last >= 0) {
    return timeMs + Math.max(0, last + daySeconds - seconds) * 1000;
  }
  return timeMs + 100;
}

/** Open only the public bot address. No account details or draft are attached. */
export const telegramUrl = "https://t.me/inlumi_bot";

export function openTelegram(): void {
  openLink(telegramUrl);
}

export function openUpdate(): void {
  openLink(releaseUrl);
}

function openLink(url: string): void {
  try {
    service("breeze-installer")(url);
  } catch {}
}

export function updateSource(): string | undefined {
  return installerSource();
}

// nice -n 15 ../../ziran/ziran/tools/private-app node --experimental-strip-types tests/clear-data-web.mjs
import assert from "node:assert/strict";
import { prepare } from "../src/device/web.ts";

// Drive the provider callbacks directly. No browser profile, filesystem or network.
const owned = ["breeze-lists", "habits", "practice", "diary-1", "lumi"].map(
  (name) => `ziran:${name}:document:record`
);
owned.push(`ziran:diary-${"a".repeat(40)}:document:${"b".repeat(64)}.jpg.65536`);
const kept = [
  "ziran:entity:document:key",
  "ziran:breezes:document:x",
  "ziran:diary:other:key",
  "ziran:practice:document:..",
  "unrelated"
];

function exercise(mode, request = "clear") {
  const app = prepare();
  let reloads = 0,
    closed = 0,
    aborted = false;
  const notice = new Map();
  globalThis.location = {
    reload() {
      reloads++;
    }
  };
  globalThis.sessionStorage = {
    setItem(key, value) {
      notice.set(key, value);
    },
    getItem(key) {
      return notice.get(key);
    },
    removeItem(key) {
      notice.delete(key);
    }
  };
  globalThis.localStorage = Object.fromEntries(
    [...kept, ...owned].map((k) => [k, "synthetic"])
  );
  Object.defineProperty(localStorage, "removeItem", {
    value(key) {
      if (mode === "denied") throw Error("storage disabled");
      delete this[key];
    }
  });
  const deleted = [],
    cursor = {};
  const change = {
    objectStore() {
      return { openCursor: () => cursor };
    },
    abort() {
      aborted = true;
      this.onabort?.();
    }
  };
  const opening = {
    transaction: change,
    result: {
      transaction(name, access) {
        assert.equal(name, "documents");
        assert.equal(access, "readwrite");
        if (mode === "missing store") throw Error("no documents");
        return change;
      },
      close() {
        closed++;
      }
    }
  };
  const opened = [];
  const requests = [];
  const database = {
    open(name) {
      opened.push(name);
      if (name === "ziran-documents") return opening;
      const request = {};
      requests.push(request);
      return request;
    }
  };
  globalThis.indexedDB = database;
  globalThis.window = { indexedDB: database };
  assert.equal(app.call("old-keys"), "");
  assert.equal(app.call(request), "started");
  assert.equal(app.call(request), "failed");
  assert.deepEqual(opened, ["ziran-documents"]); // Never open the older /home IDBFS.
  if (mode === "legacy only") {
    opening.onupgradeneeded();
    assert(aborted);
    opening.onerror();
  } else if (mode === "open error") {
    opening.onerror();
  } else {
    opening.onsuccess();
    assert.equal(closed, 1);
    if (mode !== "missing store") {
      for (const key of [...kept, ...owned]) {
        const namespace =
          mode === "inconsistent" ? "entity" : key.split(":")[1];
        cursor.result = {
          key,
          value: { namespace },
          delete() {
            deleted.push(key);
          },
          continue() {}
        };
        cursor.onsuccess();
        if (aborted) break;
      }
      if (mode === "inconsistent") assert(aborted);
      else {
        assert.deepEqual(deleted, owned);
        assert.equal(reloads, 0);
        if (mode === "abort") change.abort();
        else change.oncomplete();
      }
    }
  }
  const done = mode === "success" || mode === "legacy only";
  if (["success", "legacy only", "denied", "library error"].includes(mode)) {
    for (const name of ["practice-music", "practice-sounds", "breeze-guests"]) {
      assert.equal(reloads, 0);
      assert.equal(opened.at(-1), "/ziran/libraries/" + name);
      const request = requests.shift();
      if (name === "breeze-guests") {
        let cancelled = false;
        request.transaction = { abort() { cancelled = true; } };
        request.onupgradeneeded();
        assert(cancelled);
        request.onerror();
      } else {
        let cleared = false;
        const store = { clear() { cleared = true; } };
        const tx = { objectStore: () => store };
        request.result = {
          transaction(table, access) {
            assert.equal(table, "FILE_DATA");
            assert.equal(access, "readwrite");
            return tx;
          },
          close() {}
        };
        request.onsuccess();
        assert(cleared);
        if (mode === "library error") tx.onabort();
        else tx.oncomplete();
      }
    }
    assert.equal(opened.length, 4);
  }
  assert.equal(reloads, 1);
  assert.equal(
    app.call("cleared"),
    done ? "done" : ["denied", "library error"].includes(mode) ? "partial" : "failed"
  );
  assert.equal(app.call("cleared"), "");
  for (const key of kept) assert.equal(localStorage[key], "synthetic");
  for (const key of owned)
    assert.equal(localStorage[key], done || mode === "library error" ? undefined : "synthetic");
}
for (const mode of [
  "success",
  "legacy only",
  "library error",
  "denied",
  "abort",
  "open error",
  "missing store",
  "inconsistent"
])
  exercise(mode);
exercise("success", "clear-keep-keys");
console.log("clear-data-web: ok");

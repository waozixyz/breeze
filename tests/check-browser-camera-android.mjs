// Run via check-browser-camera-android.sh on the USB Moto with a test subject.
// Talk only to a newly created Chrome tab. No gallery, screenshots or downloads.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { setTimeout as delay } from "node:timers/promises";

const prefix = process.argv[2];
assert.match(prefix, /^diary-camera-[a-f0-9-]{36}$/);
const serial = "ZE2223BQZT";
function adb(...args) {
  return execFileSync("adb", ["-s", serial, ...args], {
    encoding: "utf8",
    timeout: 10000,
  }).trim();
}
assert.equal(adb("shell", "getprop ro.serialno"), serial);
assert.match(adb("shell", "dumpsys power | grep mWakefulness="), /Awake/);

const assets = new Map();
for (const suffix of [
  ".html",
  ".js",
  ".wasm",
  "-web.zx",
  "-native-module.mjs",
  "-native-derive-worker.js",
]) {
  const type = suffix.endsWith("js")
    ? "text/javascript"
    : suffix === ".html"
      ? "text/html"
      : suffix === ".wasm"
        ? "application/wasm"
        : "application/octet-stream";
  assets.set("/" + prefix + suffix, {
    type,
    data: readFileSync("build/" + prefix + suffix),
  });
}
const host = `breeze-${randomUUID()}.localhost`;
const server = createServer((request, response) => {
  const asset = assets.get(request.url);
  if (
    !asset ||
    request.method !== "GET" ||
    request.headers.host !== new URL(origin).host
  ) {
    response.writeHead(404).end();
    return;
  }
  response
    .writeHead(200, {
      "Content-Type": asset.type,
      "Cache-Control": "no-store",
      "Content-Security-Policy":
        "default-src 'self' blob: data:; script-src 'self' blob: 'unsafe-eval'; style-src 'self' 'unsafe-inline'; frame-src 'none'; connect-src 'self' blob: data:",
    })
    .end(asset.data);
});

// A direct connection avoids discovering or attaching to other Chrome tabs.
async function connect(url) {
  const socket = new WebSocket(url);
  await once(socket, "open", { signal: AbortSignal.timeout(8000) });
  let sequence = 0;
  const pending = new Map();
  socket.onmessage = ({ data }) => {
    const { id, result, error } = JSON.parse(data);
    pending.get(id)?.(result, error);
  };
  return {
    close: () => socket.close(),
    send(method, params = {}) {
      return new Promise((resolve, reject) => {
        const id = ++sequence;
        const timer = setTimeout(() => {
          pending.delete(id);
          reject(new Error(`Timeout in ${method}`));
        }, 12000);
        pending.set(id, (result, error) => {
          clearTimeout(timer);
          pending.delete(id);
          if (error) reject(new Error(`${method}: ${error.message}`));
          else resolve(result);
        });
        socket.send(JSON.stringify({ id, method, params }));
      });
    },
  };
}

let origin, forward, reverse, browser, tab, target, granted;
async function evaluate(expression) {
  const reply = await tab.send("Runtime.evaluate", {
    expression: `location.origin === ${JSON.stringify(origin)} && (${expression})`,
    returnByValue: true,
    awaitPromise: true,
    userGesture: true,
  });
  if (reply.exceptionDetails)
    throw new Error(
      reply.exceptionDetails.exception?.description?.split("\n")[0] ??
        "Page exception",
    );
  return reply.result.value;
}
async function waitFor(name, expression) {
  const end = Date.now() + 60000;
  while (Date.now() < end) {
    const result = await evaluate(expression);
    if (result) return result;
    await delay(250);
  }
  throw new Error(`Timeout waiting for ${name}`);
}
async function click(selector) {
  const node = `document.querySelector(${JSON.stringify(selector)})`;
  await waitFor(
    selector,
    `${node}?.getBoundingClientRect().width && !${node}.disabled`,
  );
  await evaluate(`${node}.click()`);
}
async function openDiary() {
  await click("#breeze-tab-profile");
  await click("#breeze-open-diary");
  await waitFor("Diary editor", `!!document.querySelector('#diary-photos')`);
}

// Runs inside the disposable tab. Ziran draws the inline photo itself, so the
// accessibility img has no src. Verify the actual JPEGs in Diary's document store.
async function storedPictures(reloaded) {
  function read(request) {
    return new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
  const db = await read(indexedDB.open("ziran-documents"));
  const parts = new Map();
  try {
    const store = db.transaction("documents").objectStore("documents");
    for (const { key, name, text } of await read(store.getAll())) {
      const match = /^([a-f0-9]{64})\.jpg\.(\d+)$/.exec(name);
      if (!key.startsWith("ziran:diary-") || !match) continue;
      const [, hash, offset] = match;
      if (!parts.has(hash)) parts.set(hash, []);
      parts.get(hash).push({ offset: Number(offset), text });
    }
  } finally {
    db.close();
  }
  if (parts.size !== 2) throw Error("Expected an original and a preview");
  const sizes = [];
  for (const [hash, blocks] of parts) {
    const bytes = new Uint8Array(
      blocks.reduce((size, b) => size + b.text.length / 2, 0),
    );
    for (const { offset, text } of blocks) {
      for (let i = 0; i < text.length; i += 2)
        bytes[offset + i / 2] = parseInt(text.slice(i, i + 2), 16);
    }
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
    if (
      Array.from(digest, (b) => b.toString(16).padStart(2, "0")).join("") !==
      hash
    )
      throw Error("Incomplete or corrupt Diary photo");
    const image = await createImageBitmap(
      new Blob([bytes], { type: "image/jpeg" }),
    );
    sizes.push([image.width, image.height]);
    image.close();
  }
  const names = Array.from(parts.keys()).sort().join();
  if (!reloaded) sessionStorage.testPhotos = names;
  if (sessionStorage.testPhotos !== names)
    throw Error("Diary photos changed after reload");
  return sizes.sort((a, b) => b[0] - a[0]);
}

async function photo(reloaded) {
  await waitFor(
    "inline Diary photo",
    `document.querySelector('.diary-inline-photo img')?.getBoundingClientRect().width > 0`,
  );
  return evaluate(`(${storedPictures})(${reloaded})`);
}

try {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const port = server.address().port;
  adb("reverse", "--no-rebind", `tcp:${port}`, `tcp:${port}`);
  reverse = `tcp:${port}`;
  origin = `http://${host}:${port}`;
  forward = adb("forward", "tcp:0", "localabstract:chrome_devtools_remote");
  const endpoint = `http://127.0.0.1:${forward}/json/`;
  const get = async (path, method = "GET") => {
    const reply = await fetch(endpoint + path, {
      method,
      signal: AbortSignal.timeout(8000),
    });
    assert(reply.ok, `Chrome ${path}: ${reply.status}`);
    return reply.json();
  };
  const version = await get("version");
  console.log(serial, version.Browser, prefix);
  browser = await connect(version.webSocketDebuggerUrl);
  target = await get("new?about:blank", "PUT");
  tab = await connect(target.webSocketDebuggerUrl);
  const url = `${origin}/${prefix}.html`;
  const navigation = await tab.send("Page.navigate", { url });
  assert(!navigation.errorText, navigation.errorText);
  await click("#breeze-guide-close");
  await openDiary();
  console.log("Diary opened on the temporary origin");
  await click("#diary-photos");
  const dialog = "dialog[open]";
  await waitFor(
    "camera chooser",
    `!!document.querySelector('dialog[open] video')`,
  );
  if (process.argv[3] !== "--capture") {
    console.log("PASS camera chooser");
  } else {
    await browser.send("Browser.setPermission", {
      origin,
      permission: { name: "camera" },
      setting: "granted",
    });
    granted = true;
    // The first visible button is Camera. Once the stream starts it becomes Insert photo.
    await click(`${dialog} button:not([hidden])`);
    const dimensions = await waitFor(
      "live camera",
      `(() => {
      const video = document.querySelector('dialog[open] video');
      if (!video?.videoWidth || video.readyState < 2) return false;
      window.testTracks = video.srcObject.getTracks();
      return [video.videoWidth, video.videoHeight, testTracks[0].getSettings().facingMode];
    })()`,
    );
    console.log("Live camera", dimensions);
    assert.equal(dimensions[2], "environment");
    assert.equal(await evaluate("document.visibilityState"), "visible");
    await click(`${dialog} button:not([hidden])`);
    await waitFor(
      "camera release",
      `testTracks.every(t => t.readyState === 'ended')`,
    );
    const before = await photo(false);
    assert.deepEqual(before[0], dimensions.slice(0, 2));
    assert.equal(Math.max(...before[1]), 512);
    console.log("Diary original and preview", before);
    await delay(1800);
    await tab.send("Page.reload", { ignoreCache: true });
    await waitFor(
      "reloaded app",
      `typeof window.testTracks === 'undefined' && !!document.querySelector('#breeze-tab-profile')`,
    );
    await openDiary();
    assert.deepEqual(await photo(true), before);
    console.log("PASS same Diary image after reload, camera released");
  }
} finally {
  const cleanup = [];
  async function clean(action) {
    try {
      await action();
    } catch (e) {
      cleanup.push(e);
    }
  }
  if (granted)
    await clean(() =>
      browser.send("Browser.setPermission", {
        origin,
        permission: { name: "camera" },
        setting: "prompt",
      }),
    );
  if (tab) {
    await clean(() => tab.send("Page.navigate", { url: "about:blank" }));
    await clean(() =>
      tab.send("Storage.clearDataForOrigin", { origin, storageTypes: "all" }),
    );
    tab.close();
  }
  if (target)
    await clean(() =>
      browser.send("Target.closeTarget", { targetId: target.id }),
    );
  browser?.close();
  if (forward) await clean(() => adb("forward", "--remove", `tcp:${forward}`));
  if (reverse) await clean(() => adb("reverse", "--remove", reverse));
  server.close();
  server.closeAllConnections();
  if (cleanup.length)
    throw new AggregateError(cleanup, "Camera fixture cleanup failed");
}

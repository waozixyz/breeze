#!/usr/bin/env node

import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { accessSync, constants, existsSync, mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const extensionRoot = resolve(process.argv[2] || "build/dist/chrome-web-store");
const timeoutMs = Number(process.env.INBE_EXTENSION_TEST_TIMEOUT_MS || 120000);
const userDataDir = mkdtempSync(join(tmpdir(), "inbe-chrome-extension-"));

function canExecute(path) {
  try {
    accessSync(path, constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

function findOnPath(command) {
  if (command.includes("/"))
    return canExecute(command) ? command : "";
  for (const dir of (process.env.PATH || "").split(":")) {
    if (!dir) continue;
    const path = join(dir, command);
    if (canExecute(path)) return path;
  }
  return "";
}

function resolveChromium() {
  const candidates = [
    process.env.CHROME || "",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "chromium",
    "chromium-browser",
    "google-chrome",
    "google-chrome-stable",
  ].filter(Boolean);

  for (const candidate of candidates) {
    const browser = findOnPath(candidate);
    if (browser) return browser;
  }
  throw new Error(`Chrome/Chromium not found; tried ${candidates.join(", ")}`);
}

function delay(ms) {
  return new Promise((resolveDelay) => setTimeout(resolveDelay, ms));
}

class Cdp {
  constructor(chrome) {
    this.input = chrome.stdio[3];
    this.nextId = 1;
    this.pending = new Map();
    this.exceptions = new Map();
    this.error = null;
    let buffered = "";
    let stderrTail = "";
    chrome.stderr.on("data", (data) => {
      stderrTail = (stderrTail + data).slice(-3000);
    });
    chrome.stdio[4].setEncoding("utf8").on("data", (chunk) => {
      const messages = (buffered + chunk).split("\0");
      buffered = messages.pop();
      for (const message of messages) this.onMessage(JSON.parse(message));
    });
    chrome.once("error", (error) => this.fail(error));
    chrome.once("close", (code, signal) => {
      this.fail(new Error(`Chromium closed (${code ?? signal}): ${stderrTail.trim()}`));
    });
    this.input.on("error", (error) => this.fail(error));
    chrome.stdio[4].on("error", (error) => this.fail(error));
  }

  onMessage(message) {
    if (message.method === "Runtime.exceptionThrown") {
      const error = message.params.exceptionDetails;
      this.exceptions.set(message.sessionId, error.exception?.description || error.text);
      return;
    }
    const request = this.pending.get(message.id);
    if (!request) return;
    this.pending.delete(message.id);
    clearTimeout(request.timer);
    if (message.error) request.reject(new Error(`${request.method}: ${message.error.message}`));
    else request.resolve(message.result || {});
  }

  async send(method, params = {}, sessionId = undefined) {
    if (this.error) throw this.error;
    const id = this.nextId++;
    const payload = { id, method, params };
    if (sessionId) payload.sessionId = sessionId;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`timed out waiting for ${method}`));
      }, timeoutMs);
      this.pending.set(id, { method, resolve, reject, timer });
      this.input.write(JSON.stringify(payload) + "\0");
    });
  }

  fail(error) {
    if (this.error) return;
    this.error = error;
    for (const request of this.pending.values()) {
      clearTimeout(request.timer);
      request.reject(error);
    }
    this.pending.clear();
  }
}

async function waitForTarget(cdp, predicate, label) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const { targetInfos } = await cdp.send("Target.getTargets");
    const match = targetInfos.find(predicate);
    if (match) return match;
    await delay(250);
  }
  throw new Error(`timed out waiting for target: ${label}`);
}

async function attach(cdp, targetId) {
  const { sessionId } = await cdp.send("Target.attachToTarget", {
    targetId,
    flatten: true,
  });
  await cdp.send("Runtime.enable", {}, sessionId);
  return sessionId;
}

async function evaluate(cdp, sessionId, expression, awaitPromise = false) {
  const result = await cdp.send("Runtime.evaluate", {
    expression,
    awaitPromise,
    returnByValue: true,
  }, sessionId);
  if (result.exceptionDetails) {
    throw new Error(`evaluation failed: ${JSON.stringify(result.exceptionDetails)}`);
  }
  return result.result.value;
}

async function waitForPageReady(cdp, sessionId) {
  const start = Date.now();
  let lastState = {};
  while (Date.now() - start < timeoutMs) {
    const value = await evaluate(cdp, sessionId, `JSON.stringify({
      extension: !!window.__inbeExtension,
      runtimeReady: !!(window.Module && Module.__inbeRuntimeReady),
      focused: document.hasFocus(),
      visibility: document.visibilityState,
      status: document.querySelector('#status')?.textContent,
      runtimeScript: !!document.querySelector('script[src="index.js"]'),
      appReady: !!window.Module?.__inbeAppReady,
      storageError: window.Module?.__inbeStorageLastError,
      asyncifyState: window.Module?.Asyncify?.state,
      lastLog: window.Module?.__inbeLastLog,
      href: location.href
    })`);
    const state = JSON.parse(value);
    lastState = { ...state, exception: cdp.exceptions.get(sessionId) };
    if (state.runtimeReady) return state;
    await delay(500);
  }
  assert.equal(lastState.extension, true, `extension flag missing at ${lastState.href || "unknown page"}`);
  throw new Error(`extension app page did not become runtime-ready: ${JSON.stringify(lastState)}`);
}

async function waitForWorkerApi(cdp, sessionId) {
  const start = Date.now();
  let lastState;
  while (Date.now() - start < timeoutMs) {
    lastState = JSON.parse(await evaluate(cdp, sessionId, `JSON.stringify({
      hasBreakApi: !!globalThis.__inbeExtensionBreaks,
      hasChromeStorage: !!globalThis.chrome?.storage?.local,
      hasNotifications: !!globalThis.chrome?.notifications,
      hasAlarms: !!globalThis.chrome?.alarms
    })`));
    if (Object.values(lastState).every(Boolean)) return;
    await delay(250);
  }
  throw new Error(`extension service worker did not initialize: ${JSON.stringify(lastState)}`);
}

async function waitForWorkerBreakConfig(cdp, worker, predicate, label) {
  const start = Date.now();
  let lastConfig = null;
  while (Date.now() - start < timeoutMs) {
    lastConfig = JSON.parse(await evaluate(cdp, worker, `chrome.storage.local.get('inbeBreakConfig').then((data) => JSON.stringify(data.inbeBreakConfig || null))`, true));
    if (predicate(lastConfig)) return lastConfig;
    await delay(500);
  }
  throw new Error(`timed out waiting for worker break config ${label}: ${JSON.stringify(lastConfig)}`);
}

async function main() {
  assert.ok(existsSync(join(extensionRoot, "manifest.json")), "missing built extension manifest");
  assert.ok(existsSync(join(extensionRoot, "service_worker.js")), "missing built extension worker");
  assert.ok(existsSync(join(extensionRoot, "index.html")), "missing built extension page");

  const chromium = resolveChromium();
  const syncServer = createServer((request, response) => {
    response.writeHead(200, {
      "Access-Control-Allow-Origin": "*",
      "Content-Type": "text/plain",
    });
    response.end(request.url === "/sync-probe" ? "custom sync server reachable" : "unexpected path");
  });
  await new Promise((resolveReady) => syncServer.listen(0, "127.0.0.1", resolveReady));
  const syncServerPort = syncServer.address().port;
  const args = [
    "--headless=new",
    "--use-gl=angle",
    "--use-angle=swiftshader-webgl",
    "--enable-unsafe-swiftshader",
    "--disable-breakpad",
    "--disable-crash-reporter",
    "--disable-crashpad",
    "--disable-dev-shm-usage",
    "--no-first-run",
    "--no-default-browser-check",
    "--remote-debugging-pipe",
    "--enable-unsafe-extension-debugging",
    `--user-data-dir=${userDataDir}`,
    "about:blank",
  ];
  if (process.env.INBE_EXTENSION_NO_SANDBOX || (typeof process.getuid === "function" && process.getuid() === 0))
    args.splice(1, 0, "--no-sandbox");

  const chrome = spawn(chromium, args, { stdio: ["ignore", "ignore", "pipe", "pipe", "pipe"] });

  try {
    // Chrome's unpacked-extension command is available over its private debugging pipe.
    const cdp = new Cdp(chrome);
    const { id: extensionId } = await cdp.send("Extensions.loadUnpacked", { path: extensionRoot });
    await cdp.send("Target.setDiscoverTargets", { discover: true });

    const workerTarget = await waitForTarget(
      cdp,
      (target) => target.type === "service_worker" &&
        target.url === `chrome-extension://${extensionId}/service_worker.js`,
      "extension service worker",
    );
    const worker = await attach(cdp, workerTarget.targetId);
    // CDP can discover the worker before Chrome installs its extension APIs.
    await waitForWorkerApi(cdp, worker);

    const appUrl = `chrome-extension://${extensionId}/index.html`;
    await waitForWorkerBreakConfig(cdp, worker, (config) => config !== null, "at installation");
    const installedTargets = await cdp.send("Target.getTargets");
    assert.ok(!installedTargets.targetInfos.some((target) => target.url.startsWith(appUrl)),
      "install leaves the app runtime unloaded");

    await evaluate(cdp, worker, `globalThis.__inbeExtensionBreaks.requestBreakNow(1).then(() => true)`, true);
    const workerState = JSON.parse(await evaluate(cdp, worker, `chrome.storage.local.get(['inbeBreakConfig', 'inbeBreakState']).then((data) => JSON.stringify({
      enabled: data.inbeBreakConfig && data.inbeBreakConfig.enabled,
      notificationId: data.inbeBreakState && data.inbeBreakState.timers && data.inbeBreakState.timers[1].notificationId
    }))`, true));
    assert.equal(workerState.enabled, true);
    assert.equal(workerState.notificationId, "inbe-break-1");

    const breakSettingsUrl = `${appUrl}?inbe_launch=break-settings`;
    const openSettings = `openApp(${JSON.stringify(breakSettingsUrl)})`;
    await evaluate(cdp, worker, `Promise.all([${openSettings}, ${openSettings}]).then(() => true)`, true);
    const settingsTarget = await waitForTarget(cdp,
      (target) => target.type === "page" && target.url === breakSettingsUrl, "break settings tab");
    await evaluate(cdp, worker, `${openSettings}.then(() => true)`, true);
    const openedTargets = await cdp.send("Target.getTargets");
    assert.deepEqual(openedTargets.targetInfos.filter((target) => target.url === breakSettingsUrl)
      .map((target) => target.targetId), [settingsTarget.targetId], "opening again reuses the existing tab");
    const page = await attach(cdp, settingsTarget.targetId);
    await cdp.send("Page.bringToFront", {}, page);
    const readyState = await waitForPageReady(cdp, page);
    assert.ok(readyState.href.includes("chrome-extension://"));

    const customServerResponse = await evaluate(cdp, page,
      `fetch('http://127.0.0.1:${syncServerPort}/sync-probe').then((response) => response.text())`, true);
    assert.equal(customServerResponse, "custom sync server reachable");

    const pageExports = JSON.parse(await evaluate(cdp, page, `(() => {
      Module._app_web_test_enable_extension_breaks(60);
      return JSON.stringify({
        host: Module._app_web_extension_host(),
        enabled: Module._app_web_extension_breaks_enabled(),
        limitS: Module._app_web_extension_break_timer_limit_s(1),
        showPostpone: Module._app_web_extension_break_timer_show_postpone(1)
      });
    })()`));
    assert.deepEqual(pageExports, {
      host: 1,
      enabled: 1,
      limitS: 60,
      showPostpone: 1,
    });
    await evaluate(cdp, page, `window.__inbeExtensionBreakNow(1); true`);
    const configFromPage = await waitForWorkerBreakConfig(
      cdp,
      worker,
      (config) => !!config && config.enabled === true &&
        config.timers && config.timers[1] &&
        config.timers[1].limitS === 60 &&
        config.timers[1].showPostpone === true,
      "from app bridge",
    );

    await cdp.send("Target.createTarget", {
      url: `chrome-extension://${extensionId}/index.html?inbe_launch=habits`,
    });
    await waitForTarget(cdp, (target) => target.type === "page" && target.url.includes("inbe_launch=habits"), "habits launch page");

    console.log(`Chrome extension live test passed (${extensionId})`);
  } finally {
    chrome.kill("SIGTERM");
    await delay(250);
    await new Promise((resolveClosed) => syncServer.close(resolveClosed));
    rmSync(userDataDir, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(`Chrome extension live test failed: ${error.stack || error.message}`);
  process.exit(1);
});

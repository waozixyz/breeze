// Build app.tsx --target web -o build/backup-web, then run one mode at a time:
// ../../ziran/ziran/tools/private-app node tests/backup-browser.mjs [download|firefox|picker|switch|quota|upgrade|photos|recovery]
// Every mode needs python3 ../practice/figure/pack-models.py assets/figure build/assets/figure.
// quota uses Chromium with the standard build. switch uses Firefox with both the
// standard build and tests/backup-account-browser.test.tsx built for web as
// build/backup-account-web. Add --retry to test the new account's import button.
// Set PLAYWRIGHT_BROWSERS_PATH to a Firefox installation cache visible to private-app.
// BREEZE_BACKUP_PACKAGE names an inbe-windows.zip or inbe-web.zip release artifact.
// It exercises the packaged app in the selected browser, without launching the installer.
// --music also requires persistent browser file libraries for Practice.
import { checkRecovery } from "./recovery-browser.mjs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { existsSync, mkdirSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
const { chromium, firefox } = createRequire(
  process.env.ZIRAN_ROOT ? resolve(process.env.ZIRAN_ROOT, "package.json") :
    new URL("../../../ziran/ziran/package.json", import.meta.url)
)("playwright-core");
assert.equal(process.env.HARMONY_DESKTOP_RECOVERY, "0");
// Run one mode per private-app invocation. Firefox uses Playwright's Firefox build.
const mode = process.argv[2] ?? "download";
assert(["firefox", "download", "picker", "switch", "quota", "upgrade", "photos", "recovery"].includes(mode));
const picker = mode === "picker";
assert(process.env.DISPLAY && !/^:0(\.|$)/.test(process.env.DISPLAY));
assert.equal(resolve(process.env.XDG_DATA_HOME, ".."), resolve(process.env.HOME, ".."));
const browser =
  mode === "firefox" || mode === "switch" || mode === "upgrade"
    ? await firefox.launch()
    : await chromium.launch({
        headless: !picker,
        executablePath: "/usr/bin/chromium",
        args: ["--enable-unsafe-swiftshader", ...(mode === "recovery" ?
          ["--enable-automation", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] : [])],
        // Use GTK directly. The private session cannot mount the document portal.
        env: picker
          ? {
              ...process.env,
              DBUS_SESSION_BUS_ADDRESS:
                "unix:path=" + process.env.XDG_RUNTIME_DIR + "/unused",
              GSETTINGS_BACKEND: "memory"
            }
          : process.env
      });
const prefix = process.env.BREEZE_BACKUP_WEB ?? "backup-web";
const packaged = process.env.BREEZE_BACKUP_PACKAGE;
if (packaged) {
  assert(["download", "picker", "firefox", "quota"].includes(mode));
  assert(/\binbe-(windows|web)\.zip$/.test(packaged));
}
const archiveRoot = packaged?.endsWith("inbe-windows.zip") ? "web/" : "";
const entry = mode === "switch" ? "backup-account-web" : prefix;
assert(/^[\w-]+$/.test(prefix));
const errors = [];
async function serveBuild(page) {
  await page.route("**/*", (route) => {
    const u = new URL(route.request().url());
    if ((mode === "upgrade" || packaged) && u.origin === "http://127.0.0.1" &&
        /^\/build\/web\/[\w./-]+$/.test(u.pathname)) {
      const body = execFileSync("unzip", ["-p", packaged ?? "build/inbe-web.zip", archiveRoot + u.pathname.slice(1)],
        { maxBuffer: 32 * 1024 * 1024 });
      const contentType = u.pathname.endsWith(".html") ? "text/html" :
        u.pathname.endsWith(".wasm") ? "application/wasm" :
        /\.m?js$/.test(u.pathname) ? "text/javascript" : "application/octet-stream";
      return route.fulfill({ body, contentType });
    }
    const file = resolve("build", u.pathname.slice(1));
    return u.origin === "http://127.0.0.1" &&
      (/^\/assets\/figure\/\w+\.vrm$/.test(u.pathname) || /^\/[\w.-]+$/.test(u.pathname) &&
        (u.pathname.startsWith("/" + prefix) || u.pathname.startsWith("/" + entry))) &&
      existsSync(file)
      ? route.fulfill({ path: file })
      : route.abort();
  });
}
async function profile(width) {
  const page = await browser.newPage({
    viewport: { width, height: 800 },
    locale: "en-US"
  });
  page.setDefaultTimeout(12000);
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message.slice(0, 300));
  });
  await serveBuild(page);
  // Exercise the ordinary download branch in browsers without a save picker.
  if (mode === "download" || mode === "quota" || mode === "photos")
    await page.addInitScript(() => {
      window.showSaveFilePicker = undefined;
    });
  if (mode === "upgrade") {
    const archive = execFileSync("sha256sum", ["build/inbe-web.zip"], { encoding: "utf8" });
    assert.equal(archive.split(" ")[0], "120f55e4b17fb9bce3a192b65b754122095003636e1907878569fc59cb9717fa");
    await page.goto("http://127.0.0.1/build/web/index.html");
    await page.press("#breeze-guide-close", "Enter");
    await page.click("#breeze-tab-habits");
    const button = await page.waitForSelector('[id^="habit-day-"][aria-pressed="false"]');
    const id = "#" + (await button.getAttribute("id"));
    await button.click();
    await page.waitForSelector(id + '[aria-pressed="true"]');
    await delay(1500);
    await page.goto(`http://127.0.0.1/${prefix}.html`);
    await page.click("#breeze-tab-habits");
    await page.waitForSelector(id + '[aria-pressed="true"]');
    await page.click("#breeze-tab-profile");
    await page.click("#breeze-account");
    const zip = await save(page, "Habits");
    execFileSync("unzip", ["-t", zip]);
    return page;
  }
  await page.goto(packaged
    ? "http://127.0.0.1/build/web/index.html#/start"
    : `http://127.0.0.1/${entry}.html`);
  assert.equal(
    await page.evaluate(() => typeof window.showSaveFilePicker === "function"),
    picker
  );
  try {
    await page.press("#breeze-guide-close", "Enter");
    if (mode === "photos") return page;
    await page.click("#breeze-tab-profile");
    await page.click("#breeze-account");
    await page.click("#breeze-data");
  } catch (e) {
    console.log(
      (await page.locator("body").innerText()).slice(-650),
      await page
        .locator("[id^=breeze-]")
        .evaluateAll((nodes) => nodes.map((n) => n.id).slice(-25))
    );
    throw e;
  }
  return page;
}
const apps = ["Diary", "Practice", "Habits", "Lists"];
async function choose(page, file) {
  const pending = page.waitForEvent("filechooser");
  await page.click("#breeze-data-import");
  await (await pending).setFiles(file);
}
async function completed(page) {
  await page.waitForSelector(
    "#breeze-backup-done:visible, #breeze-backup-problem:visible",
    { timeout: 30000 }
  );
  if (await page.isVisible("#breeze-backup-problem"))
    throw Error(await page.innerText("#breeze-backup-problem"));
}
async function restore(page, file, only) {
  await choose(page, file);
  await page.waitForSelector("#breeze-backup-confirm");
  const text = await page.innerText("#breeze-backup");
  for (const label of apps) {
    assert.equal(text.includes(label + " · 1"), !only || only === label, text);
  }
  await page.click("#breeze-backup-confirm");
  await completed(page);
  return page.innerText("#breeze-backup-done");
}
let serial = 0;
async function nativeSave(cancel) {
  // The browser's GTK dialog is outside Playwright. Only use the private X server.
  const xdo = (...args) => execFileSync("xdotool", args, { encoding: "utf8" }).trim();
  const dialog = execFileSync(
    "timeout",
    [
      "10",
      "xdotool",
      "search",
      "--sync",
      "--onlyvisible",
      "--name",
      "^(Save( File| As)?|Warning: this site can see edits you make)$"
    ],
    { encoding: "utf8" }
  )
    .trim()
    .split("\n")
    .at(-1);
  await delay(300);
  xdo("windowfocus", "--sync", dialog);
  const downloads = resolve(process.env.HOME, "Downloads");
  mkdirSync(downloads, { recursive: true });
  const file = resolve(downloads, `transfer-${++serial}.zip`);
  if (!cancel) {
    xdo("key", "ctrl+a");
    xdo("type", "--delay", "5", file);
    await delay(300);
  }
  xdo("key", cancel ? "Escape" : "alt+s");

  return file;
}
async function save(page, only, cancel = false) {
  await page.click("#breeze-data");
  await page.click("#breeze-data-export");
  await page.waitForSelector("#breeze-backup-confirm");
  if (only)
    for (const app of apps) {
      if (app !== only) await page.click("#breeze-backup-" + app.toLowerCase());
    }
  await page.click("#breeze-backup-confirm");
  const pending = picker ? null : page.waitForEvent("download");
  await page.click("#breeze-backup-save");
  let file;
  if (picker) file = await nativeSave(cancel);
  else {
    const download = await pending;
    assert.match(download.suggestedFilename(), /^breeze-\d{4}-\d{2}-\d{2}\.zip$/);
    file = resolve(process.env.XDG_DATA_HOME, `download-${++serial}.zip`);
    await download.saveAs(file);
  }
  if (cancel) {
    await page.waitForSelector("#breeze-backup-progress", { state: "hidden" });
    assert(!existsSync(file));
    assert(!(await page.isVisible("#breeze-backup-done")));
    return;
  }
  await completed(page);
  assert.match(
    await page.innerText("#breeze-backup-done"),
    picker ? /Export saved/ : /as a download/
  );
  assert(existsSync(file));
  return file;
}
function python(...args) {
  return execFileSync("python3", args, { encoding: "utf8" }).trim();
}
async function pickedPhotos() {
  const page = await profile(720);
  await page.click("#breeze-tab-profile");
  await page.click("#breeze-open-diary");
  const pending = page.waitForEvent("filechooser");
  await page.click("#diary-photos");
  const chooser = await pending;
  assert.equal(await chooser.element().getAttribute("accept"), "image/*");
  const sample = execFileSync("python3", [
    "-c",
    "import sys; sys.path.insert(0, 'tests'); from large_diary import picture; sys.stdout.buffer.write(picture(64,800,600))"
  ], { maxBuffer: 2000000 });
  await chooser.setFiles({ name: "sample.png", mimeType: "image/png", buffer: sample });
  await page.waitForSelector("#diary-photos-smaller");
  await delay(1500);
  await page.reload();
  await page.click("#breeze-tab-profile");
  await page.click("#breeze-account");
  python("tests/backup-browser-archive.py", await save(page, "Diary"), "picked");
  await page.close();
}
async function accountChange() {
  const page = await profile(400);
  const file = python("tests/check-backup.py", "--fixture-photo");
  await choose(page, file);
  await page.waitForSelector("#breeze-backup-problem");
  assert.match(
    await page.innerText("#breeze-backup-problem"),
    /Stopped because the account changed/
  );
  assert(!(await page.isVisible("#breeze-backup-confirm")));
  // Reopen the same origin in the production app without the account-change hook.
  await page.goto(`http://127.0.0.1/${prefix}.html`);
  await page.click("#breeze-tab-profile");
  await page.click("#breeze-account");
  await page.click("#breeze-data");
  await page.click("#breeze-data-sync");
  for (const label of apps) {
    const control = page.locator("#breeze-sync-" + label.toLowerCase());
    assert.equal(await control.getAttribute("aria-checked"), "true");
    assert((await page.innerText("#breeze-sync")).includes(label));
  }
  assert(!(await page.isVisible("#breeze-sync-all")));
  await page.click("#breeze-sync-clear");
  assert(!(await page.isVisible("#breeze-sync-diary")));
  await page.click("#breeze-remove-lists");
  await page.click("#breeze-sync-next");
  const warning = await page.innerText("#breeze-sync");
  assert(warning.includes("Lists") && warning.includes("Other devices"), warning);
  assert(!warning.includes("Diary"));
  await page.click("#breeze-sync-cancel");
  await page.click("#breeze-data");
  await page.click("#breeze-data-export");
  await page.waitForSelector("#breeze-backup-confirm");
  const preview = await page.innerText("#breeze-backup");
  for (const label of apps) assert(preview.includes(label + " · 0"), preview);
  if (!process.argv.includes("--retry")) return;
  await page.press("#breeze-backup-cancel", "Enter");
  await page.click("#breeze-data");
  assert.match(await restore(page, file), /Imported entries: 7/);
}

async function lowStorage() {
  const page = await profile(720);
  // Keep a real record in the destination so a failed write cannot silently
  // clear existing data and still pass a successful retry.
  await choose(page, python("tests/check-backup.py", "--fixture"));
  for (const app of ["diary", "practice", "habits"])
    await page.click("#breeze-backup-" + app);
  await page.click("#breeze-backup-confirm");
  await completed(page);
  assert.match(await page.innerText("#breeze-backup-done"), /Imported entries: 2\b/);
  const before = await save(page);
  const file = python("tests/check-backup.py", "--fixture-photo");
  await page.click("#breeze-data");
  await choose(page, file);
  await page.waitForSelector("#breeze-backup-confirm");
  const session = await page.context().newCDPSession(page);
  const origin = new URL(page.url()).origin;
  try {
    await session.send("Storage.overrideQuotaForOrigin", { origin, quotaSize: 1 });
    const usage = await session.send("Storage.getUsageAndQuota", { origin });
    assert(usage.overrideActive && usage.quota === 1 && usage.usage > 1);
    // Allow Chromium's cached write allowance to expire. Verify rejection in
    // the same bucket, since the reported limit alone does not prove enforcement.
    await delay(33000);
    const failure = await page.evaluate(async () => {
      const db = await new Promise((resolve, reject) => {
        const open = indexedDB.open("quota-probe", 1);
        open.onupgradeneeded = () => open.result.createObjectStore("probe");
        open.onsuccess = () => resolve(open.result);
        open.onerror = () => reject(open.error);
      });
      try {
        return await new Promise((resolve) => {
          const tx = db.transaction("probe", "readwrite");
          tx.onabort = () => resolve(tx.error?.name);
          tx.oncomplete = () => resolve("committed");
          tx.objectStore("probe").put("quota", "test");
        });
      } finally {
        db.close();
      }
    });
    assert.equal(failure, "QuotaExceededError");
    await page.click("#breeze-backup-confirm");
    await page.waitForSelector(
      "#breeze-backup-problem:visible, #breeze-backup-done:visible"
    );
    assert.match(
      await page.innerText(
        "#breeze-backup-problem:visible, #breeze-backup-done:visible"
      ),
      /Export or import failed/
    );
  } finally {
    await session.send("Storage.overrideQuotaForOrigin", { origin });
    await session.detach();
  }
  await page.reload();
  await page.click("#breeze-tab-profile");
  await page.click("#breeze-account");
  python("tests/backup-browser-archive.py", before, await save(page), "");
  await page.click("#breeze-data");
  assert.match(await restore(page, file), /Imported entries: 5\b/);
  python("tests/backup-browser-archive.py", await save(page), "photo");
}

async function transfers() {
  const source = await profile(400);
  const legacy = python("tests/check-backup.py", "--fixture");
  await choose(source, {
    name: "invalid.zip",
    mimeType: "application/zip",
    buffer: Buffer.from("broken")
  });
  await source.waitForSelector("#breeze-backup-problem");
  assert.match(
    await source.innerText("#breeze-backup-problem"),
    /not a valid Inner Breeze export/
  );
  await source.click("#breeze-data");
  await choose(source, legacy);
  await source.click("#breeze-backup-cancel");
  await source.click("#breeze-data");
  assert.match(await restore(source, legacy), /Imported entries: [1-9]/);
  if (picker) await save(source, undefined, true);
  const plain = await save(source);
  const wide = await profile(980);
  if (mode === "firefox") {
    // Reload after Practice has restored shared achievements and Diary starts.
    await choose(wide, plain);
    await wide.waitForSelector("#breeze-backup-confirm");
    await wide.evaluate(() => {
      const observer = new MutationObserver(() => {
        if (
          document
            .querySelector("#breeze-backup-progress")
            ?.textContent.includes("2 / 4")
        ) {
          observer.disconnect();
          location.reload();
        }
      });
      observer.observe(document.body, {
        subtree: true,
        childList: true,
        characterData: true
      });
    });
    await wide.click("#breeze-backup-confirm");
    await wide.waitForSelector("#breeze-backup-problem");
    assert.match(
      await wide.innerText("#breeze-backup-problem"),
      /import was interrupted/
    );
    const [retry] = await Promise.all([
      wide.waitForEvent("filechooser"),
      wide.press("#breeze-backup-problem-action", "Enter")
    ]);
    await retry.setFiles(plain);
    await wide.click("#breeze-backup-confirm");
    await completed(wide);
    assert.match(
      await wide.innerText("#breeze-backup-done"),
      /Imported entries: [1-9]/
    );
    await wide.reload();
    await wide.click("#breeze-tab-profile");
    await wide.click("#breeze-account");
  } else {
    assert.match(await restore(wide, plain), /Imported entries: [1-9]/);
  }
  await wide.click("#breeze-data");
  assert.match(await restore(wide, plain), /Nothing new/);
  if (mode === "firefox") {
    python("tests/backup-browser-archive.py", plain, await save(wide), "");
  }
  await wide.close();
  await source.close();
  const seed = await profile(520);
  assert.match(
    await restore(seed, python("tests/check-backup.py", "--fixture-photo")),
    /Imported entries: 7/
  );
  await seed.reload();
  await seed.click("#breeze-tab-profile");
  await seed.click("#breeze-account");
  const photo = await save(seed);
  const mixed = python(
    "tests/backup-browser-archive.py",
    photo,
    process.argv.includes("--music") ? "music" : "photo"
  );
  await seed.close();
  const full = await profile(720);
  assert.match(await restore(full, mixed), /Imported entries: [1-9]/);
  for (const only of [undefined, ...apps]) {
    console.log("Transfer", only ?? "all");
    const zip = await save(full, only);
    const check = (path) =>
      python("tests/backup-browser-archive.py", mixed, path, only?.toLowerCase() ?? "");
    check(zip);
    const target = await profile(720);
    assert.match(await restore(target, zip, only), /Imported entries: [1-9]/);
    await target.click("#breeze-data");
    assert.match(await restore(target, zip, only), /Nothing new/);
    await target.reload();
    await target.click("#breeze-tab-profile");
    await target.click("#breeze-account");
    check(await save(target, only));
    await target.close();
  }
}
try {
  console.log(mode, browser.version());
  if (mode === "upgrade") await profile(720);
  else if (mode === "recovery")
    await checkRecovery(browser, prefix, ["clear", "orientation", "lists", "camera"], serveBuild);
  else if (mode === "photos") await pickedPhotos();
  else if (mode === "quota") await lowStorage();
  else if (mode === "switch") await accountChange();
  else await transfers();
  assert.deepEqual(errors, []);
  console.log("PASS Breeze browser backup", mode);
} finally {
  await browser.close();
}

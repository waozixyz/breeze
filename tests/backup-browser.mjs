// Build app.tsx --target web -o build/backup-web. Run in tools/private-app.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { existsSync } from "node:fs";
const { chromium } = createRequire(
  new URL("../../../ziran/package.json", import.meta.url)
)("playwright-core");
assert.equal(process.env.HARMONY_DESKTOP_RECOVERY, "0");
const browser = await chromium.launch({
  executablePath: "/usr/bin/brave-browser",
  args: ["--enable-unsafe-swiftshader"]
});
const errors = [];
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
  await page.route("**/*", (route) => {
    const u = new URL(route.request().url());
    const file = resolve("build", u.pathname.slice(1));
    return u.origin === "http://127.0.0.1" &&
      /^\/backup-web[\w.-]+$/.test(u.pathname) &&
      existsSync(file)
      ? route.fulfill({ path: file })
      : route.abort();
  });
  // Exercise the ordinary download branch in browsers without a save picker.
  await page.addInitScript(() => {
    window.showSaveFilePicker = undefined;
  });
  await page.goto("http://127.0.0.1/backup-web.html");
  try {
    await page.press("#breeze-guide-close", "Enter");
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
async function restore(page, file) {
  const choose = page.waitForEvent("filechooser");
  await page.click("#breeze-data-import");
  await (await choose).setFiles(file);
  await page.waitForSelector("#breeze-backup-confirm");
  for (const label of ["Diary", "Practice", "Habits", "Lists"]) {
    assert((await page.innerText("#breeze-backup")).includes(label + " · 1"));
  }
  await page.click("#breeze-backup-confirm");
  await page.waitForSelector("#breeze-backup-done");
  const result = await page.innerText("#breeze-backup-done");
  console.log(result);
  return result;
}
try {
  const legacy = execFileSync("python3", ["tests/check-backup.py", "--fixture"], {
    encoding: "utf8"
  }).trim();
  const a = await profile(400);
  assert.match(await restore(a, legacy), /Imported entries: [1-9]/);
  await a.click("#breeze-data");
  await a.click("#breeze-data-export");
  await a.waitForSelector("#breeze-backup-confirm");
  console.log(await a.innerText("#breeze-backup"));
  await a.click("#breeze-backup-confirm");
  const pending = a.waitForEvent("download");
  await a.click("#breeze-backup-save");
  const download = await pending;
  assert.match(download.suggestedFilename(), /^breeze-\d{4}-\d{2}-\d{2}\.zip$/);
  await a.waitForSelector("#breeze-backup-done");
  console.log(await a.innerText("#breeze-backup-done"));
  const b = await profile(980);
  assert.match(await restore(b, await download.path()), /Imported entries: [1-9]/);
  await b.click("#breeze-data");
  assert.match(await restore(b, await download.path()), /Nothing new/);
  const photo = execFileSync("python3", ["tests/check-backup.py", "--fixture-photo"], {
    encoding: "utf8"
  }).trim();
  const c = await profile(520);
  const chooser = c.waitForEvent("filechooser");
  await c.click("#breeze-data-import");
  await (await chooser).setFiles(photo);
  await c.waitForSelector("#breeze-backup-confirm");
  assert.match(await c.innerText("#breeze-backup"), /With photos · 1 · 97 KB/);
  await c.click("#breeze-backup-confirm");
  const result = c
    .locator("#breeze-backup-done, #breeze-backup-problem")
    .filter({ visible: true });
  await result.first().waitFor();
  const summary = await result.first().innerText();
  console.log(summary);
  assert.match(summary, /Imported entries: 7/);
  await c.reload();
  await c.click("#breeze-tab-profile");
  await c.click("#breeze-account");
  await c.click("#breeze-data");
  await c.click("#breeze-data-export");
  await c.waitForSelector("#breeze-backup-confirm");
  console.log(await c.innerText("#breeze-backup"));
  assert.match(await c.innerText("#breeze-backup"), /With photos · 1 · 97 KB/);
  await c.click("#breeze-backup-confirm");
  const saved = c.waitForEvent("download");
  await c.click("#breeze-backup-save");
  const zip = await (await saved).path();
  execFileSync("python3", [
    "-c",
    `
import hashlib, sys, zipfile
with zipfile.ZipFile(sys.argv[1]) as z:
    photo, = [name for name in z.namelist() if name.startswith('diary/photos/')]
    assert photo == 'diary/photos/' + hashlib.sha256(z.read(photo)).hexdigest() + '.png'
`,
    zip
  ]);
  const d = await profile(720);
  assert.match(await restore(d, zip), /Imported entries: 7/);
  assert.deepEqual(errors, []);
  console.log("PASS Breeze browser backup");
} finally {
  await browser.close();
}

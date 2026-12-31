// Build app.tsx --target web -o build/web-cursor-check first.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";

const { chromium } = createRequire(
  new URL("../../../ziran/ziran/package.json", import.meta.url)
)("playwright-core");
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM,
  args: ["--enable-unsafe-swiftshader"],
  headless: true
});
try {
  for (const density of [1, 1.25, 2]) {
    const page = await browser.newPage({
      viewport: { width: 721, height: 803 },
      deviceScaleFactor: density,
      locale: "en-US"
    });
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.route("**/*", route => {
      const url = new URL(route.request().url());
      const path = resolve("build", url.pathname.slice(1));
      return url.origin === "http://127.0.0.1" &&
        /^\/(web-cursor-check|assets\/figure\/)[\w.-]+$/.test(url.pathname) && existsSync(path)
        ? route.fulfill({ path }) : route.abort();
    });
    await page.goto("http://127.0.0.1/web-cursor-check.html");
    for (const id of ["guide-close", "tab-habits", "tab-profile", "account", "data"]) {
      const control = page.locator(`#breeze-${id}`);
      await control.waitFor({timeout: 12000});
      const box = await control.boundingBox();
      const x = box.x + box.width / 2, y = box.y + box.height / 2;
      await page.mouse.move(x, y);
      const cursor = await control.evaluate(node => {
        const { x, y, width, height } = node.getBoundingClientRect();
        return getComputedStyle(document.elementFromPoint(x + width / 2, y + height / 2)).cursor;
      });
      assert.equal(cursor, "pointer", `${id} at ${density}x`);
      await page.mouse.click(x, y);
    }
    assert.deepEqual(await page.locator("canvas").first().evaluate(canvas =>
      [canvas.width, canvas.height]), [Math.round(721 * density), Math.round(803 * density)]);
    assert.deepEqual(errors, []);
    await page.close();
    console.log(`PASS Breeze guide, tabs, account and data cursors at ${density}x`);
  }
} finally {
  await browser.close();
}

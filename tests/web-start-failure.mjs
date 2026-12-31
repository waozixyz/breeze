// The published page explains a failed start and can try again. Build app.tsx
// --target web -o build/backup-web and pack the models as in backup-browser.mjs, then
// node tests/web-start-failure.mjs
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";

const { chromium } = createRequire(
  new URL("../../../ziran/ziran/package.json", import.meta.url)
)("playwright-core");
const root = resolve(import.meta.dirname, "..");
const shell = readFileSync(resolve(root, "site/web.html"), "utf8")
  .replaceAll("${runtime}", "app").replace("${preloads}", "")
  .replace("./index.js", "./backup-web.js");
const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--enable-unsafe-swiftshader"],
  headless: true
});
try {
  for (const lost of ["assets/figure/man.vrm", "backup-web-web.zx"]) {
    let fail = true;
    const page = await browser.newPage({ locale: "en-US" });
    await page.route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== "http://127.0.0.1") return route.abort();
      if (url.pathname === "/build/web/") {
        return route.fulfill({ body: shell, contentType: "text/html" });
      }
      const name = url.pathname.replace("/build/web/app/", "");
      const path = resolve(root, "build", name);
      return existsSync(path) && !(fail && name === lost)
        ? route.fulfill({ path }) : route.abort();
    });
    await page.goto("http://127.0.0.1/build/web/");
    const retry = page.getByRole("button", { name: "Try again" });
    await retry.waitFor({ timeout: 30000 });
    assert(await page.getByText("Could not load the app.").isVisible());
    fail = false;
    await retry.click();
    await page.locator("#breeze-guide-close").waitFor({ timeout: 30000 });
    assert.equal(await page.locator("#breeze-loading").count(), 0);
    console.log("PASS a start without", lost);
    await page.close();
  }
} finally {
  await browser.close();
}

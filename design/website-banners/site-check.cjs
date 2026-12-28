const { chromium } = require("playwright-core");
const fs = require("node:fs"),
  assert = require("node:assert/strict"),
  path = require("node:path");
const out = process.env.HOME + "/Documents/inner-breeze/Website-banners/Site-";
const root = path.resolve(__dirname, "../../site");
(async () => {
  const browser = await chromium.launch({
    headless: false,
    executablePath: process.env.HOME + "/.local/opt/brave-origin/brave",
    args: [
      "--use-angle=swiftshader",
      "--hide-scrollbars",
      "--enable-unsafe-swiftshader",
      "--disable-background-networking",
    ],
  });
  try {
    const result = { errors: [], checks: [] };
    for (const [width, height] of [
      [1366, 820],
      [390, 844],
      [740, 375],
      [667, 375],
      [320, 568],
      [568, 320],
      [768, 1024],
      [844, 390],
    ]) {
      const page = await browser.newPage({
        viewport: { width, height },
        reducedMotion: "reduce",
        offline: true,
        hasTouch: true,
      });
      page.setDefaultTimeout(12000);
      page.on("pageerror", (e) => {
        console.log(e);
        result.errors.push(String(e));
      });
      page.on("console", (m) => {
        if (
          m.type() === "error" &&
          !m.location().url.includes("/site-icons/")
        ) {
          console.log(m.text().slice(0, 450));
          result.errors.push(m.text());
        }
      });
      // Resolve the deployed URL layout directly from the checkout without a server.
      await page.route("**/*", (route) => {
        const url = new URL(route.request().url());
        assert.equal(url.origin, "https://innerbreeze.org");
        // These icons come from the separate published app archive (site/prepare.py).
        if (url.pathname.startsWith("/site-icons/")) return route.abort();
        const file =
          url.pathname === "/"
            ? "index.html"
            : url.pathname.startsWith("/css/")
              ? url.pathname.slice(1)
              : "static" + url.pathname;
        return route.fulfill({ path: path.join(root, file) });
      });
      await page.goto("https://innerbreeze.org/");
      const c = page.locator("canvas.scene"),
        button = page.locator(".breath-controls button");
      await button.waitFor();
      await page.evaluate(() => document.fonts.ready);
      assert.equal(await button.textContent(), "Play motion");
      assert.equal(
        await page.locator(".vista .action").getAttribute("href"),
        "/build/web/",
      );
      assert.equal(
        await page.locator(".vista .scroll").getAttribute("href"),
        "#practices",
      );
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth),
        await page.evaluate(() => document.documentElement.clientWidth),
      );
      const gl = await c.evaluate((el) => {
        const ctx = el.getContext("webgl2");
        return ctx.getParameter(
          ctx.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL,
        );
      });
      const box = await c.boundingBox(),
        x = width * (width <= 768 && height >= width ? 0.5 : 0.74),
        y = box.height * (width <= 768 && height >= width ? 0.69 : 0.5);
      const scroll = await page.locator(".vista .scroll").boundingBox();
      const checkControl = async () => {
        const b = await button.boundingBox();
        assert(b.y + b.height <= height && b.x + b.width <= width);
        assert(b.y + b.height <= scroll.y || b.x >= scroll.x + scroll.width);
      };
      await checkControl();
      const action = await page.locator(".vista .action").boundingBox();
      assert(action.y + action.height < height);
      assert(
        width <= 768 && height >= width
          ? action.y + action.height < y - box.height * 0.185
          : action.x + action.width <
              x - Math.min(width * 0.23, box.height * 0.32),
      );
      assert(
        (await c.evaluate((el) => getComputedStyle(el).touchAction)).includes(
          "pan-y",
        ),
      );
      await page.mouse.move(x, y);
      assert(
        await c.evaluate(
          (el) =>
            el.matches(":hover") && getComputedStyle(el).cursor === "default",
        ),
      );
      const shot = () => c.screenshot({ type: "jpeg", quality: 93 });
      const before = await shot();
      assert(before.equals(await shot()));
      await page.screenshot({ path: out + width + ".jpg", quality: 94 });
      await page.mouse.down();
      assert(
        await c.evaluate(
          (el) =>
            el.matches(":active") && getComputedStyle(el).cursor === "default",
        ),
      );
      assert(!before.equals(await shot()));
      await page.mouse.up();
      assert(before.equals(await shot()));
      await c.press("Space");
      assert.equal(await c.getAttribute("aria-pressed"), "false");
      await button.click();
      await page.getByText("Exhale", { exact: true }).waitFor();
      await checkControl();
      const moving = await shot();
      await page.waitForTimeout(500);
      assert(!moving.equals(await shot()));
      await button.click();
      assert.equal(await button.textContent(), "Play motion");
      const client = await page.context().newCDPSession(page);
      const swipe = (type, dy) =>
        client.send("Input.dispatchTouchEvent", {
          type,
          touchPoints: type === "touchEnd" ? [] : [{ x, y: y - dy }],
        });
      await swipe("touchStart", 0);
      await swipe("touchMove", 35);
      await swipe("touchMove", 100);
      await swipe("touchEnd", 100);
      await page.waitForFunction(() => window.scrollY > 0);
      assert.equal(await c.getAttribute("aria-pressed"), "false");
      result.checks.push({
        touchScroll: true,
        width,
        height,
        gl,
        holdRelease: true,
        reducedMotion: true,
        animation: true,
      });
      console.log("Site", width);
      await page.close();
    }
    assert.deepEqual(result.errors, []);
    fs.writeFileSync(out + "evidence.json", JSON.stringify(result, null, 2));
  } finally {
    await browser.close();
  }
})();

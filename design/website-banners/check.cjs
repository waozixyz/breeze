const { chromium } = require("playwright-core"),
  fs = require("node:fs"),
  assert = require("node:assert/strict");
const out = process.env.HOME + "/Documents/inner-breeze/Website-banners/";
(async () => {
  const browser = await chromium.launch({
    headless: false,
    executablePath: process.env.HOME + "/.local/opt/brave-origin/brave",
    args: [
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
      "--disable-background-networking",
    ],
  });
  try {
    const evidence = { browser: browser.version(), errors: [], checks: [] };
    for (const [width, height] of [
      [1366, 820],
      [390, 844],
      [740, 375],
    ]) {
      const page = await browser.newPage({
        viewport: { width, height },
        hasTouch: true,
        reducedMotion: "reduce",
        offline: true,
      });
      page.on("console", (m) => {
        if (m.type() === "error") {
          console.log(m.text().slice(0, 900));
          evidence.errors.push(m.text());
        }
      });
      page.on("pageerror", (e) => {
        console.log(e);
        evidence.errors.push(String(e));
      });
      await page.goto("file://" + out + "index.html");
      await page.evaluate(() => document.fonts.ready);
      evidence.gl = await page.evaluate(() => {
        let gl = document.querySelector("canvas").getContext("webgl2");
        return [
          gl.getParameter(gl.VERSION),
          gl.getParameter(
            gl.getExtension("WEBGL_debug_renderer_info")
              .UNMASKED_RENDERER_WEBGL,
          ),
        ];
      });
      assert.equal(
        await page.locator("#motion").getAttribute("aria-label"),
        "Play motion",
      );
      const c = page.locator("canvas"),
        box = await c.boundingBox();
      for (const name of ["Lake", "Bloom", "Peaks"]) {
        await page.getByRole("button", { name, exact: true }).click();
        const cursors = {};
        const checkArrow = async (state) => {
          cursors[state] = await c.evaluate(
            (el) => getComputedStyle(el).cursor,
          );
          assert.equal(cursors[state], "default", `${name} ${state}`);
        };
        await checkArrow("idle");
        assert(
          await page
            .locator("a, button")
            .evaluateAll((els) =>
              els.every((el) => getComputedStyle(el).cursor === "pointer"),
            ),
        );
        const file = name + "-" + width;
        await page.screenshot({ path: out + file + ".jpg", quality: 93 });
        const snap = () => c.screenshot({ type: "jpeg", quality: 90 });
        const before = await snap();
        assert(before.equals(await snap()));
        const x = Math.round(width * (width > 500 ? 0.74 : 0.5)),
          y = Math.round(
            box.height * (name === "Lake" ? 0.85 : width > 500 ? 0.51 : 0.68),
          );
        if (name === "Lake") {
          const horizon = width === 390 ? 0.75 : 0.53;
          await page.mouse.click(
            x,
            Math.round(box.height * (width === 390 ? 0.52 : 0.32)),
          );
          assert(before.equals(await snap()), "Sky tap disturbed water");
          await page.mouse.click(x, Math.round(box.height * (horizon + 0.035)));
          const shore = await snap();
          assert(!before.equals(shore), "No near-shore response");
          fs.writeFileSync(out + file + "-shore.jpg", shore);
          await page.mouse.click(
            x,
            Math.round(box.height * (width === 390 ? 0.52 : 0.32)),
          );
          assert(shore.equals(await snap()), "Sky tap cleared existing ripple");
          evidence[file] = { skyUnchanged: true, shoreResponse: true };
        }
        if (width < 500 && name !== "Bloom")
          await page.touchscreen.tap(name === "Peaks" ? 42 : x, y);
        else {
          await page.mouse.move(x, y);
          assert(await c.evaluate((el) => el.matches(":hover")));
          await checkArrow("hover");
          await page.mouse.down();
          assert(await c.evaluate((el) => el.matches(":active")));
          await checkArrow("pressed");
          await page.mouse.move(name === "Peaks" ? 47 : x - 24, y);
          await checkArrow("dragging");
        }
        const after = await snap();
        await page.mouse.up();
        assert(!before.equals(after), file);
        fs.writeFileSync(out + file + "-interaction.jpg", after);
        evidence.checks.push({
          file,
          cursors,
          stableAtRest: true,
          changedOnInput: true,
        });
        console.log(file);
      }
      await page.locator("#motion").click();
      const moving = await c.screenshot();
      await page.waitForTimeout(350);
      assert(!moving.equals(await c.screenshot()));
      await page.getByRole("button", { name: "Bloom", exact: true }).click();
      const cue = page.locator("#cue");
      await cue.getByText(/Inhale/).waitFor();
      const gathered = await c.screenshot({ type: "jpeg", quality: 92 });
      await cue.getByText(/Exhale/).waitFor();
      const expanded = await c.screenshot({ type: "jpeg", quality: 92 });
      assert(!expanded.equals(gathered));
      fs.writeFileSync(out + `Bloom-${width}-gathered.jpg`, gathered);
      fs.writeFileSync(out + `Bloom-${width}-expanded.jpg`, expanded);
      await cue.getByText(/Inhale/).waitFor();
      await page.mouse.move(width * 0.74, box.height * 0.68);
      await page.mouse.down();
      await cue.getByText(/Hold to open the petals/).waitFor();
      await page.mouse.up();
      await cue.getByText(/Exhale/).waitFor();
      evidence[`Bloom-${width}`] = { cycle: true, holdAndRelease: true };
      await page.close();
    }
    assert.deepEqual(evidence.errors, []);
    evidence.playback = true;
    fs.writeFileSync(out + "evidence.json", JSON.stringify(evidence, null, 2));
  } finally {
    await browser.close();
  }
})();

// Each case has its own disposable origin storage. Only serve the current build.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

// Run via backup-browser.mjs recovery. For a remote disposable Chromium, forward
// the build server to loopback and pass its port in BREEZE_TEST_HTTP.
export async function checkRecovery(browser, prefix, cases, serveBuild) {
  assert(/^[\w-]+$/.test(prefix));
  let failed = false;
  for (const name of cases) {
    const context = await browser.newContext({
      viewport: { width: 720, height: 830 },
      hasTouch: name === "camera",
      locale: "en-US",
    });
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message.slice(0, 160)));
    const origin = new URL("http://127.0.0.1");
    if (serveBuild) await serveBuild(page);
    else {
      assert(/^\d+$/.test(process.env.BREEZE_TEST_HTTP));
      origin.port = process.env.BREEZE_TEST_HTTP;
      await page.route("https://**", (route) => route.abort());
    }
    const click = (id) => page.click("#" + id);
    const account = async () => {
      await click("breeze-tab-profile");
      await click("breeze-account");
    };
    const open = async (app) => {
      await click("breeze-tab-profile");
      await click("breeze-open-" + app);
    };
    await page.addInitScript(() => {
      window.showSaveFilePicker = undefined;
      const create = URL.createObjectURL.bind(URL);
      URL.createObjectURL = (blob) => {
        if (blob.type === "application/zip") window.testArchive = blob;
        return create(blob);
      };
    });
    async function save() {
      await account();
      await click("breeze-data");
      await click("breeze-data-export");
      await click("breeze-backup-confirm");
      await click("breeze-backup-save");
      await page.waitForSelector("#breeze-backup-done");
      return Buffer.from(
        await page.evaluate(async () =>
          Array.from(new Uint8Array(await window.testArchive.arrayBuffer())),
        ),
      );
    }
    async function select(id, file) {
      const pending = page.waitForEvent("filechooser");
      await click(id);
      const chooser = await pending;
      if (file.mimeType === "image/png")
        assert.equal(await chooser.element().getAttribute("accept"), "image/*");
      await chooser.setFiles(file);
    }
    try {
      await page.goto(`${origin.origin}/${prefix}.html`, { timeout: 45000 });
      await page.press("#breeze-guide-close", "Enter", { timeout: 45000 });
      if (name === "clear") {
        await account();
        await click("breeze-data");
        await click("breeze-data-clear");
        await page.evaluate(() => {
          localStorage["ziran:diary-test:document:note"] = "old";
          localStorage["ziran:entity:document:keep"] = "key marker";
          localStorage.other = "keep";
        });
        await Promise.all([
          page.waitForEvent("load"),
          click("breeze-clear-data-confirm"),
        ]);
        assert.deepEqual(
          await page.evaluate(() => [
            localStorage.getItem("ziran:diary-test:document:note"),
            localStorage["ziran:entity:document:keep"],
            localStorage.other,
          ]),
          [null, "key marker", "keep"],
        );
        await page.waitForSelector("#breeze-guide-close");
      } else if (name === "orientation") {
        await account();
        await click("entity-appearance");
        const options = page.locator(
          ".breeze-display .breeze-options [aria-pressed]",
        );
        await options.first().waitFor();
        const cdp = await context.newCDPSession(page);
        for (const [width, height, type, angle] of [
          [830, 720, "landscapePrimary", 90],
          [720, 830, "portraitPrimary", 0],
        ]) {
          await cdp.send("Emulation.setDeviceMetricsOverride", {
            width,
            height,
            deviceScaleFactor: 1,
            mobile: false,
            screenOrientation: { type, angle },
          });
          await page.waitForFunction(
            ([w, h, a]) =>
              innerWidth === w &&
              innerHeight === h &&
              screen.orientation.angle === a,
            [width, height, angle],
          );
          await options.first().waitFor({ state: "visible" });
        }
        // Wait for Chromium's actual reply before checking whether Breeze
        // kept or rolled back the requested orientation.
        await page.evaluate(() => {
          const orientation = screen.orientation;
          const lock = orientation.lock.bind(orientation);
          orientation.lock = (type) => {
            const result = lock(type);
            window.orientationReply = result.then(() => true, () => false);
            return result;
          };
        });
        let expected = 0;
        for (const index of [1, 2, 3, 0]) {
          await page.evaluate(() => { window.orientationReply = undefined; });
          await options.nth(index).click();
          if (index === 1 || index === 2) {
            await page.waitForFunction(() => !!window.orientationReply);
            if (await page.evaluate(() => window.orientationReply)) expected = index;
          } else expected = index;
          console.log("Orientation request", index, "expected", expected);
          await page.waitForFunction((i) =>
            document.querySelectorAll(".breeze-display .breeze-options [aria-pressed]")[i]
              ?.getAttribute("aria-pressed") === "true", expected);
          assert.deepEqual(
            await options.evaluateAll((nodes) =>
              nodes.map((node) => node.getAttribute("aria-pressed")),
            ),
            [0, 1, 2, 3].map((i) => String(i === expected)),
          );
        }
      } else if (name === "photos" || name === "camera") {
        if (name === "camera") {
          const cdp = await browser.newBrowserCDPSession();
          const { arguments: flags } = await cdp.send(
            "Browser.getBrowserCommandLine",
          );
          await cdp.detach();
          assert(
            flags.includes("--use-fake-device-for-media-stream"),
            "Refusing to use a real camera",
          );
          await context.grantPermissions(["camera"], { origin: origin.origin });
        }
        await open("diary");
        let dimensions = [800, 600];
        if (name === "camera") {
          await click("diary-photos");
          const dialog = page.locator("dialog[open]");
          await dialog.getByRole("button", { name: "Camera", exact: true }).tap();
          const shutter = dialog.getByRole("button", { name: "Insert photo" });
          await shutter.waitFor();
          dimensions = await dialog.locator("video").evaluate((video) => {
            window.cameraTracks = video.srcObject.getTracks();
            return [video.videoWidth, video.videoHeight];
          });
          assert(dimensions.every((edge) => edge > 0));
          await shutter.tap();
          await page.waitForFunction(() =>
            window.cameraTracks.every((track) => track.readyState === "ended"),
          );
        } else {
          const buffer = execFileSync(
            "python3",
            [
              "-c",
              "import sys; sys.path.insert(0,'tests'); from large_diary import picture; sys.stdout.buffer.write(picture(64,800,600))",
            ],
            { maxBuffer: 2000000 },
          );
          await select("diary-photos", {
            name: "sample.png",
            mimeType: "image/png",
            buffer,
          });
        }
        await page.waitForSelector("#diary-photos-smaller");
        await delay(1600);
        await page.reload({ timeout: 45000 });
        const file = resolve(process.env.XDG_DATA_HOME, name + ".zip");
        writeFileSync(file, await save(), { flag: "wx" });
        execFileSync("python3", [
          "tests/backup-browser-archive.py",
          file,
          "picked",
          ...dimensions.map(String),
        ]);
      } else if (name === "lists") {
        await open("lists");
        await click("lists-add");
        await page.keyboard.type("Pack boots");
        assert.equal(await page.inputValue("#lists-add"), "Pack boots");
        await page.press("#lists-add", "Enter");
        await page.waitForSelector(".lists-title");
        await delay(550);
        await page.reload({ timeout: 45000 });
        const buffer = await save();
        const task = JSON.parse(
          execFileSync(
            "python3",
            [
              "-c",
              "import sys,io,zipfile; print(zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read())).read('lists/lists.json').decode())",
            ],
            { input: buffer },
          ),
        );
        assert.equal(task.version, 2);
        assert.equal(task.tasks[0].title, "Pack boots");
        assert(task.tasks[0].updated_at > 0);
        await page.reload({ timeout: 45000 });
        await open("lists");
        await page.click(".lists-title");
        await page.click(".lists-app .mui-error");
        await delay(650);
        for (const restore of [false, true]) {
          await page.reload({ timeout: 45000 });
          await account();
          await click("breeze-data");
          await select("breeze-data-import", {
            name: "lists.zip",
            mimeType: "application/zip",
            buffer,
          });
          const box = page.locator("#breeze-backup-restore");
          await box.waitFor();
          if (restore) await box.click();
          await click("breeze-backup-confirm");
          await page.waitForSelector("#breeze-backup-done");
          await page.reload({ timeout: 45000 });
          await open("lists");
          await page.waitForSelector("#lists-add");
          await delay(500);
          assert.equal(
            await page.locator(".lists-title").count(),
            Number(restore),
          );
          if (restore)
            assert.match(await page.innerText(".lists-title"), /Pack boots/);
        }
      } else throw Error("unknown test");
      assert.deepEqual(errors, []);
      console.log("PASS", name);
    } catch (e) {
      failed = true;
      console.error(
        "FAIL",
        name,
        String(e.stack).slice(0, 500),
        errors.slice(0, 2),
      );
      console.log(
        (
          await page
            .locator("body")
            .innerText({ timeout: 2000 })
            .catch(() => "")
        ).slice(-350),
      );
      console.log(
        await page
          .locator("[id]")
          .evaluateAll((all) => all.map((n) => n.id).slice(-24))
          .catch(() => []),
      );
    } finally {
      await context.close();
    }
  }
  assert(!failed, "browser checks failed");
}

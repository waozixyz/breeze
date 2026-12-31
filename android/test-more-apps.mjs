// Isolated JSX checks. No Android package or installer state is changed.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const ts = createRequire(new URL("../../../ziran/ziran/package.json", import.meta.url))(
  "typescript"
);
const read = (path) => readFileSync(new URL("../src/" + path, import.meta.url), "utf8");
const words = new Map(
  read("i18n/en.txt")
    .split("\n")
    .map((line) => line.split("|"))
);
function compile(fileName, folder = "navigation") {
  const result = ts.transpileModule(read(folder + "/" + fileName), {
    fileName,
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.React,
      jsxFactory: "element"
    }
  });
  return new Function("exports", "require", "element", result.outputText);
}
const releases = {};
compile("releases.ts")(releases);
const render = compile("more-apps.tsx");
// null represents an absent host provider in this JSON-compatible matrix.
// These are isolated policy inputs, never evidence of a store installation.
const direct =
  "https://github.com/waozixyz/werk/releases/latest/download/werk-android.apk";
const fdroid = "https://f-droid.org/packages/xyz.waozi.pass/";
const web = "https://werk.waozi.xyz/";
const cases = process.argv[2]
  ? JSON.parse(process.argv[2])
  : [
      [null, web],
      ["sideload", direct],
      ["com.android.packageinstaller", direct],
      ["com.google.android.packageinstaller", direct],
      ["com.android.shell", direct],
      ["org.fdroid.fdroid", fdroid],
      ["org.fdroid.basic", fdroid],
      ["com.android.vending", web],
      ["unknown", web],
      ["unverified.store", web],
      ["", web],
      ["null", web],
      ["org.fdroid.fdroid.extra", web],
      ["com.android.vending.extra", web]
    ];
const element = (type, props, ...children) =>
  typeof type === "function" ? type({ ...props, children }) : { type, props, children };
function texts(node) {
  if (typeof node === "string") return [node];
  return (node?.children ?? []).flat().flatMap(texts);
}
for (const [source, expected, edition = "direct"] of [
  ...cases,
  ["sideload", direct, "gplay"],
  ["com.android.vending", web, "gplay"]
]) {
  const requests = [];
  const modules = {
    ziran: {
      service(name) {
        assert.equal(name, "breeze-installer");
        return (request) => {
          requests.push(request);
          if (request === "source") return source ?? undefined;
        };
      }
    },
    "./launcher-state": {
      word: (_, key) => {
        const text = words.get("apps_" + key);
        assert.ok(text, key);
        return text;
      }
    },
    "../profile/distribution": { localDistribution: () => ({ edition }) },
    "./releases": releases
  };
  const view = {};
  render(view, (name) => modules[name] ?? { default: name }, element);
  const cards = view.MoreApps({ locale: 0 }).children.filter(Boolean);
  assert.deepEqual(requests, ["source"]);
  // Google Play and unknown stores see only what Google Play lists, and the shop.
  const apps = edition !== "gplay" && (source === null || expected !== web);
  assert.deepEqual(
    cards.map((card) => texts(card)[0]),
    [
      ...(apps ? ["Shovey", "Werkzeug"] : []),
      "Waozi Shop"
    ]
  );
  // Only a direct install is offered package files, and only F-Droid its page.
  const shovey =
    expected === fdroid
      ? "https://f-droid.org/packages/xyz.waozi.shovey/"
      : expected === direct
        ? "https://shovey.xyz/#landing-downloads"
        : "https://shovey.xyz/?play";
  const action = { [direct]: "Android app", [fdroid]: "F-Droid", [web]: "Open" }[
    expected
  ];
  if (apps) {
    assert.equal(texts(cards.at(-2))[2], action);
    assert.equal(texts(cards[0])[2], expected === web ? "Play now" : action);
  }
  const urls = [
    ...(apps ? [shovey, expected] : []),
    "https://waozi.xyz/shop/"
  ];
  for (const [index, card] of cards.entries()) {
    if (source === null) {
      assert.equal(card.type, "a");
      assert.equal(card.props.href, urls[index]);
    } else {
      assert.equal(card.type, "button");
      card.props.onClick();
      assert.equal(requests.at(-1), urls[index]);
    }
  }
}
console.log(
  `PASS ${cases.length + 2} isolated More Apps cases: cards and where they lead (no store-install claim)`
);

// The Profile link is independent of whether this installer permits updates.
// The About block itself is the portable RN component; the shell injects the
// words, the palette variables and the platform actions into it.
const reactNative = {
  View: "view",
  Text: "text",
  StyleSheet: { create: (styles) => styles }
};
const updateModule = compile("update.ts", "profile");
const aboutModule = compile("about.tsx", "profile");
const about = {};
const profileFooter = compile("update-view.tsx", "profile");
const version = read("version.txt").trim();
for (const source of [
  undefined,
  "sideload",
  "com.android.vending",
  "org.fdroid.fdroid"
]) {
  const opened = [];
  let reports = 0;
  const update = {};
  const view = {};
  const modules = {
    "react-native": reactNative,
    ziran: { signal: (value) => ({ value }) },
    "ziran/host/host": {
      service: (name) => (request) => {
        assert.equal(name, "breeze-installer");
        if (request === "source") return source;
        opened.push(request);
        return "opened";
      }
    },
    "ziran/mui/material": { Button: "button" },
    "ziran/ui/dialog": { Dialog: "dialog", DialogBody: "body", DialogActions: "actions" },
    "../i18n/locale": { t: (_, key) => words.get(key) },
    "../version.txt": read("version.txt"),
    "./update.css": {},
    "./report": { openReport: () => reports++ },
    "./update": update,
    "./about": about
  };
  const resolve = (name) => modules[name] ?? {};
  updateModule(update, resolve, element);
  aboutModule(about, resolve, element);
  profileFooter(view, resolve, element);

  // The version line always carries the support route of the platform.
  const anchored = source === undefined;
  const footer = view.VersionLine({ locale: () => 0 });
  assert.equal(footer.type, "view");
  assert.equal(footer.props.testID, "breeze-version");
  assert.equal(footer.props.style[1].borderTopColor, "var(--mui-divider)");
  const blocks = footer.children.filter(Boolean);
  assert.deepEqual(texts(blocks[0]), [
    words.get("settings_tab_about") + " · " + version
  ]);
  assert.equal(blocks[0].props.style[1].color, "var(--mui-text-secondary)");
  const support = blocks.at(-1);
  const [report, telegram] = support.children;
  assert.equal(support.children.length, 2);
  assert.equal(report.props.id, "breeze-report");
  assert.equal(report.type, "button");
  assert.deepEqual(texts(report), [words.get("report_bug")]);
  assert.equal(reports, 0);
  report.props.onClick();
  assert.equal(reports, 1);
  assert.equal(telegram.props.id, "breeze-telegram");
  assert.equal(telegram.type, "button");
  assert.deepEqual(texts(telegram), [words.get("telegram_lumi")]);
  const dialog = view.TelegramDialog({ locale: () => 0 });
  assert.equal(dialog.props.open(), false);
  telegram.props.onClick();
  assert.equal(dialog.props.open(), true);
  assert.deepEqual(texts(dialog.children[1]), [words.get("telegram_help"), words.get("telegram_tasks")]);
  const [close, supportAction] = dialog.children[2].children;
  close.props.onClick();
  assert.equal(dialog.props.open(), false);
  telegram.props.onClick();
  assert.equal(supportAction.props.id, "breeze-telegram-open");
  assert.deepEqual(texts(supportAction), [words.get("telegram_open")]);
  assert.deepEqual(opened, []);
  assert.equal(reports, 1);
  if (anchored) {
    assert.equal(supportAction.type, "a");
    assert.equal(supportAction.props.href, "https://t.me/inlumi_bot");
    assert.equal(supportAction.props.className, "breeze-telegram-link");
  } else {
    assert.equal(supportAction.type, "button");
    supportAction.props.onClick();
    assert.deepEqual(opened, ["https://t.me/inlumi_bot"]);
  }

  // Without a published update no row exists; one appcast away it shows the
  // newer version and the download action of the platform.
  const noRow = blocks.length === 2;
  update.setUpdateTransport({
    start: () => 1,
    poll: () => ({ state: "done", status: 200, body: '{"version":"9.9.9"}' }),
    cancel: () => {},
    read: () => "",
    write: () => {}
  });
  update.setUpdateChannel("direct");
  for (const frame of [1000, 1001, 1002]) update.updateFrame(frame);
  assert.equal(update.updateStatus(), "available");
  const withRow = view.VersionLine({ locale: () => 0 }).children.filter(Boolean);
  assert.equal(noRow, true);
  const row = withRow[1];
  assert.equal(row.props.testID, "breeze-update-available");
  const [notice, action] = row.children;
  assert.deepEqual(texts(notice), [words.get("update_available_row") + " · 9.9.9"]);
  assert.deepEqual(opened, source === undefined ? [] : ["https://t.me/inlumi_bot"]);
  if (anchored) {
    assert.equal(action.type, "a");
    assert.equal(action.props.href, update.releaseUrl);
    assert.equal(action.props.className, undefined);
  } else {
    assert.equal(action.type, "button");
    action.props.onClick();
    assert.deepEqual(opened.at(-1), update.releaseUrl);
  }
}
console.log(
  "PASS Profile About: in-app report, Telegram and update row per platform"
);

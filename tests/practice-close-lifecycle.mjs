// Run the actual shutdown callbacks against observable host resource boundaries.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const ts = createRequire(
  new URL("../../../ziran/ziran/package.json", import.meta.url),
)("typescript");
function callbacks(file, names) {
  const ast = ts.createSourceFile(
    file,
    readFileSync(new URL(`../../practice/${file}`, import.meta.url), "utf8"),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  return names.map((name) => {
    const fn = ast.statements.find(
      (n) => ts.isFunctionDeclaration(n) && n.name?.text === name,
    );
    assert.ok(fn, `Missing ${name} in ${file}`);
    return fn.getText(ast).replace(/^export /, "");
  });
}
const selected = [
  ...callbacks("view.tsx", ["sessionClose", "cancelMiniExit", "endMiniSession"]),
  ...callbacks("runners/salutation.tsx", ["salutationLeave"]),
];
const js = ts.transpileModule(selected.join("\n"), {
  compilerOptions: { target: ts.ScriptTarget.ES2022 },
}).outputText;
const signal = (value) => ({ value });
const miniExitOpen = signal(true),
  miniPlayer = signal(true),
  systemPicture = signal(false);
const screen = signal("runner"),
  configured = signal("meditation");
let calls = [];
let rounds = 0;
const scope = {
  completedRounds: () => rounds,
  salutationFinish: () => {
    calls.push("results");
    screen.value = "results";
  },
  miniExitOpen,
  miniPlayer,
  systemPicture,
  screen,
  configured,
  expandMiniPlayer: () => {
    calls.push("expand");
    miniPlayer.value = miniExitOpen.value = false;
  },
  syncPicture: (enabled) => calls.push(["picture", enabled]),
  hideBackgroundPlayback: () => calls.push("background-stop"),
  goHome: () => {
    calls.push("home");
    screen.value = "home";
  },
};
for (const runner of ["whm", "meditation", "patterns", "astral", "workout"]) {
  scope[runner + "DismissPicture"] = () => {
    calls.push(runner);
    screen.value = "home";
  };
}
const controls = new Function(
  ...Object.keys(scope),
  js + ";return {endMiniSession,cancelMiniExit}",
)(...Object.values(scope));
for (const [key, expected, completed = 0] of [
  ["whm", "whm"],
  ["meditation", "meditation"],
  ["patterns", "patterns"],
  ["astral_projection", "astral"],
  ["workout", "workout"],
  ["sunsalutation", "home"],
  ["sunsalutation", "results", 2],
  ["taichi", "home"],
]) {
  rounds = completed;
  configured.value = key;
  screen.value = "runner";
  miniPlayer.value = miniExitOpen.value = true;
  calls = [];
  assert.equal(controls.cancelMiniExit(), true, "Cancel consumes the visible action");
  assert.equal(controls.endMiniSession(), true, "Stale End remains consumed");
  assert.deepEqual(calls, [], "Cancel retains runner and resources");
  assert.equal(screen.value, "runner");
  miniExitOpen.value = true;
  assert.equal(controls.endMiniSession(), true, "End consumes the visible action");
  assert.deepEqual(calls, [
    "expand",
    ["picture", false],
    "background-stop",
    expected,
  ]);
  assert.equal(controls.endMiniSession(), true, "Repeated End remains consumed");
  assert.equal(calls.length, 4, "Repeat confirm cannot save or release twice");
}
for (const [flag, value] of [
  [systemPicture, true],
  [miniPlayer, false],
  [screen, "home"],
]) {
  systemPicture.value = false;
  miniPlayer.value = miniExitOpen.value = true;
  screen.value = "runner";
  flag.value = value;
  calls = [];
  assert.equal(controls.endMiniSession(), true, "Guarded End remains consumed");
  assert.deepEqual(
    calls,
    [],
    "Out-of-session/system PiP input has no shutdown effects",
  );
}
console.log(
  "PASS Practice close lifecycle: seven runners, Cancel, guards, once-only resource shutdown",
);

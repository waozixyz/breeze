// Run the real reminder controller with a local identity and controlled idle clock.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const ts = createRequire(new URL("../../../ziran/ziran/package.json", import.meta.url))("typescript");
function load(name, require) {
  const source = readFileSync(new URL(`../src/breaks/${name}.ts`, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  });
  const exports = {};
  new Function("exports", "require", outputText)(exports, require);
  return exports;
}
const rules = load("rules", () => ({}));
let identity = "guest";
let polls = 0;
const host = {
  signal: (value) => ({ value }),
  today: () => 20261230,
  accountKey: () => identity,
  readData: () => JSON.stringify({ options: rules.defaultOptions(), historyVersion: 2 }),
  parseJson: (text) => ({ value: JSON.parse(text) }),
  writeData() {},
  desktopActivity() {
    const elapsedMs = ++polls * 1000;
    return { ok: true, elapsedMs, awakeMs: elapsedMs, idleMs: 0 };
  },
};
const c = load("controller", (path) => path === "./rules" ? rules : host);
assert.equal(c.remindersFrame(0, false), true);
const revision = c.breaksChanged.value;
assert.equal(c.remindersFrame(1, true), false, "starting without a notice leaves the runner mounted");
assert.equal(c.remindersFrame(2, false), false);
assert.equal(c.breaksChanged.value, revision);
const engine = c.reminderEngine();
engine.options.enabled = true;
assert.equal(c.remindersFrame(3, true), false);
assert.equal(c.remindersFrame(1000, true), false);
assert.equal(polls, 2);
assert.equal(engine.timers[0].active, 0);
assert.equal(c.remindersFrame(1001, false), false);
for (const state of ["prompting", "breaking"]) {
  engine.timers[0].state = state;
  assert.equal(c.reminderIndex(), 0);
  assert.equal(c.remindersFrame(1002, true), true);
  assert.equal(c.reminderIndex(), -1);
  assert.equal(c.remindersFrame(1003, true), false);
  assert.equal(c.remindersFrame(1004, false), true);
  assert.equal(c.reminderIndex(), 0);
}
identity = "";
assert.equal(c.remindersFrame(1005, true), true);
assert.equal(c.reminderIndex(), -1);
console.log("PASS Practice start, paused polling, notice hide/restore and sign-out");

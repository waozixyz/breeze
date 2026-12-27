// Check the host callbacks independently of how the checklist renders its steps.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const ts = createRequire(new URL("../../../ziran/ziran/package.json", import.meta.url))("typescript");
const source = readFileSync(new URL("../app.tsx", import.meta.url), "utf8");
const body = source.slice(source.indexOf("let routineReturn:"), source.indexOf("function back():"));
const code = ts.transpileModule(body, {compilerOptions: { target: ts.ScriptTarget.ES2022 }}).outputText;
const tab = { value: "routines" };
let open = false, account = "first", screen = "runner", binding = true;
const env = {
  createRoutinesModule: options => options, openPage: page => { tab.value = page; },
  navigate() {}, tab, habitsSession: {},
  habitsScope() {
    const owner = account;
    return {owner, node: "local", current: () => account === owner};
  },
  routineRequest(_, request) {
    open = request.op === "open" && request.id === "water";
    return open ? '{"status":"opened"}' : '{"status":"unavailable"}';
  },
  routineDayOpen: () => open,
  practiceSession: { unlockContext: () => ({current: () => binding}) },
  practiceScrollKey: () => "practice-" + screen,
  practiceRunning: () => false,
  startHostedExercise: (_, key) => key === "meditation"
};
const {steps, tick} = new Function(...Object.keys(env), code + `
return {steps: routinesSession, tick: returnToRoutine};`)(...Object.values(env));
const habit = id => steps.habit({op: "open", id});
habit("missing");
assert.equal(tab.value, "routines");
habit("water");
assert.equal(tab.value, "habits");
assert(!tick());
open = false;
assert(tick());
assert.equal(tab.value, "routines");
assert(!tick());
habit("water");
account = "second";
open = false;
assert(!tick());
assert.equal(tab.value, "habits");
tab.value = "routines";
assert(!steps.practice("unknown"));
assert(steps.practice("meditation"));
assert.equal(tab.value, "practice");
assert(!tick());
screen = "results";
assert(!tick());
screen = "home";
assert(tick());
assert.equal(tab.value, "routines");
assert(steps.practice("meditation"));
binding = false;
assert(!tick());
binding = true;
assert(!tick());
assert(steps.practice("meditation"));
tab.value = "diary";
assert(!tick());
tab.value = "practice";
assert(!tick());
console.log("PASS return after Habits and Practice, cancel on account or tab changes");

// Exercise the real shell request across an asynchronous account and Home restore.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const ts = createRequire(new URL("../../../ziran/ziran/package.json", import.meta.url))("typescript");
const app = readFileSync(new URL("../app.tsx", import.meta.url), "utf8");
const body = app.slice(app.indexOf("let requestedPractice:"), app.indexOf("const practiceAlerts"));
const js = ts.transpileModule(body, {compilerOptions: { target: ts.ScriptTarget.ES2022 }}).outputText;
let binding, card = "", owner = "guest";
const starts = [];
const env = {
  practiceSession: { unlockContext: () => binding }, practiceRunning: () => false,
  practiceStartId: () => card, accountKey: () => owner, tab: {value: "practice"},
  homeKey: id => id.slice("practice-start-".length), startExercise: key => !!starts.push(key)
};
const {request, tick} = new Function(...Object.keys(env), js + `
return {request: key => {requestedPractice = {key, owner: accountKey(), until: Date.now()+10000};}, tick: startRequestedPractice};`)(...Object.values(env));
request("-1");
tick();
binding = { key: "A", current: () => true };
tick();
tick();
assert.deepEqual(starts, []);
card = "practice-start-workout-short";
tick();
tick();
assert.deepEqual(starts, ["workout-short"]);
request("-1");
tick();
binding = {...binding, key: "B"};
tick();
request("whm");
tick();
owner = "changed";
tick();
request("meditation");
tick();
tick();
assert.deepEqual(starts, ["workout-short", "meditation"]);
console.log("PASS late home card, once-only launch, account and binding changes");

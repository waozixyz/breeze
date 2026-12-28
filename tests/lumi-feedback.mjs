import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const ts = createRequire(new URL("../../../ziran/ziran/package.json", import.meta.url))("typescript");
const turns = [], reports = [], reads = [], previews = [];
let owner = "one", reply, seq = 0, cancelled = 0;
const services = {
  ziran: {
    signal: value => ({ value }), randomId: () => String(++seq),
    parseJson: text => ({ value: JSON.parse(text) })
  },
  "ziran/time/time": { today: () => 20261228 },
  "ziran/text/utf8": { encodeUtf8: text => Buffer.from(text) },
  "ziran/crypto/sha256": { sha256: id => id.padStart(64, "0") },
  "ziran/json/json": { isObject: v => v && typeof v === "object" && !Array.isArray(v) },
  "../navigation/launcher-state": { accountKey: () => owner },
  "./update": { appVersion: "test" },
  "waozi/entity/profile": {
    canUseLumi: () => true,
    lumiTurn: (messages, tools, context) => {
      turns.push(structuredClone({ messages, tools, context }));
      return { poll: () => ({ state: "done", text: JSON.stringify(reply) }), cancel() { cancelled++; } };
    },
    sendFeedback: report => {
      reports.push(report);
      return { poll: () => reply, cancel() { cancelled++; } };
    }
  }
};
function load(fileName, expose = "") {
  const source = readFileSync(new URL("../src/" + fileName, import.meta.url), "utf8");
  const js = ts.transpileModule(source + expose, { fileName, compilerOptions: {
    target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.React
  }}).outputText;
  const exports = {};
  new Function("exports", "require", js)(exports, name => services[name] ?? {});
  return exports;
}
const chat = load("shell/lumi-tools.ts");
const form = load("profile/report.tsx", "\nexport { draft, status, send, edit, visible };\n");
chat.connectLumi((name, date, list) => {
  reads.push({ name, date, list });
  return Array.from({ length: 53 }, (_, index) => ({ name, index }));
});
const start = () => chat.askWithData([{ role: "user", content: "My habits?" }],
  () => owner === "one", message => { previews.push(message); form.openReport(message); return "review"; });
function tool(name, args = {}) {
  return { id: name, type: "function", function: { name, arguments: JSON.stringify(args) } };
}
const ask = start();
assert.equal(reads.length, 0);
reply = { role: "assistant", tool_calls: [tool("read_habits"), tool("read_routines"), tool("read_diary", { date: 20261228 })] };
assert.equal(ask.poll().state, "pending");
assert.deepEqual(reads.map(r => r.name), ["read_habits", "read_routines", "read_diary"]);
assert.equal(reads.at(-1).date, 20261228);
assert.equal(JSON.parse(turns.at(-1).messages[2].content).next_offset, 50);
reply = { role: "assistant", tool_calls: [tool("read_list", { list_id: "chores", offset: 50 })] };
assert.equal(ask.poll().state, "pending");
assert.equal(reads.at(-1).list, "chores");
assert.equal(JSON.parse(turns.at(-1).messages.at(-1).content).items.length, 3);
reply = { role: "assistant", content: "Your answer" };
assert.equal(ask.poll().text, "Your answer");
const stale = start();
owner = "two";
reply = { role: "assistant", tool_calls: [tool("read_habits")] };
assert.equal(stale.poll().state, "failed");
assert.equal(reads.length, 4);
owner = "one";
reply = { role: "assistant", tool_calls: [tool("report_feedback", { message: "Lost progress\nAfter PiP" })] };
assert.equal(start().poll().text, "review");
assert.equal(reports.length, 0);
assert.equal(form.visible.value, true);
form.send(); form.send();
assert.equal(reports.length, 1);
assert.equal(reports[0].message, previews[0]);
reply = { state: "failed" };
form.reportFrame();
assert.equal(form.draft.value, previews[0]);
form.send();
assert.equal(reports[1].id, reports[0].id);
reply = { state: "done", text: reports[1].id };
form.reportFrame();
assert.equal(form.draft.value, "");
assert.equal(form.status.value, "report_sent");
form.edit("界".repeat(11000)); form.send();
assert.equal(form.status.value, "report_size");
form.edit("New report");
form.openReport("More detail");
assert.equal(form.draft.value, "New report\n\nMore detail");
form.send();
assert.notEqual(reports[2].id, reports[1].id);
owner = "two"; form.reportFrame();
assert.equal(form.visible.value, false);
assert.equal(form.draft.value, "");
assert.equal(cancelled, 2);
console.log("PASS scoped read tools, paging, preview only, Send, duplicate suppression, receipt, retry and account switch");

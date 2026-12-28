// Drive the production shell through durable, local Entity account changes.
// The runner supplies a private HOME and a network namespace, never live data.
import { bounds, print, readData, writeData } from "ziran";
import { documents } from "ziran/storage/documents";
import type { DocumentWrite } from "ziran/storage/documents";
import { accountOwner, accountSession, accountStatus } from "waozi/entity/profile";
import { handleRequest } from "waozi/habits/embedded";
import { miniPlayer, practiceRunning, startExercise } from "waozi/practice/embedded";
import { App, closeBreezeWindow } from "../app";
import { readLumiTool } from "../src/shell/lumi-tools";
import { selectedScope, selectTab, tab } from "../src/shell/state";
import { reminderEngine, reminderIndex, reminderStatus } from "../src/breaks/controller";
import { accountKey, openPage } from "../src/navigation/launcher-state";

if (documents("breeze").read("isolated-navigation").text !== "1") {
  throw "Run tests/session-navigation.py";
}
// Test setup uses the real scalar API (SQLite), not document-file storage.
// Keep it one-shot so the reopen phase still exercises persisted settings.
const reminderSetup = documents("breeze").read("reminder-options").text;
if (
  typeof reminderSetup === "string" &&
  reminderSetup !== "" &&
  readData("breeze", "reminder-fixture-installed", 0) === 0
) {
  writeData("breeze", "breaks-local-guest", reminderSetup);
  writeData("breeze", "reminder-fixture-installed", 1);
}

let operation:
  | {
      poll: () =>
        { ok: true; owner: string } | { ok: false; error: string } | undefined;
    }
  | undefined;
let write: DocumentWrite | undefined;
let receipt = "",
  originalNode = "",
  last = "";
const ids = [
  "fixture-start",
  "fixture-lumi",
  "fixture-card-icon",
  "fixture-disabled",
  "fixture-explicit",
  "practice-start-whm",
  "fixture-create",
  "fixture-signout",
  "fixture-node",
  "fixture-original-node",
  "fixture-habits",
  "fixture-reminders",
  "practice-home-carousel",
  "practice-meditation-exit",
  "practice-meditation-exit-discard",
  "breeze-tab-practice",
  "breeze-tab-habits",
  "breeze-tab-profile",
  "breeze-bottom-nav",
  "breeze-mini-player",
  "breeze-expand-practice",
  "breeze-hide-practice",
  "practice-mini-exit-cancel",
  "practice-mini-exit-confirm",
  "habit-table-viewport",
  "add-habit-trigger",
  "add-habit-item-quick",
  "edit-name",
  "save-habit",
  "practice-meditation-circle",
  "practice-meditation-pause",
  "breeze-break-enabled",
  "breeze-break-reading",
  "breeze-break-quiet",
  "breeze-break-suspend",
  "breeze-break-resume",
  "breeze-break-mode",
  "breeze-break-notice",
  "breeze-break-skip",
  "breeze-break-start",
  "breeze-break-done",
  "breeze-break-postpone",
  "breeze-break-countdown",
  "breeze-account",
  "breeze-app-back"
];

function changeNode(restore: boolean): boolean {
  const session = accountSession();
  if (!session || !session.owner) throw "Expected a signed-in local account";
  const result = session.store.profile(session.owner).update((value) => {
    if (!originalNode) originalNode = value.nodes[value.preferred];
    const node = restore ? originalNode : "https://waozi.xyz";
    if (!value.nodes.includes(node)) value.nodes.push(node);
    // Entity stamps the server list and preferred server together on local edits.
    value.preferred = value.nodes.indexOf(node);
    return true;
  });
  if (!result.ok) throw "Local node write rejected";
  receipt = "pending-node";
  write = result.write;
  return true;
}

function observe(time: number): boolean {
  if (operation) {
    const result = operation.poll();
    if (result) {
      if (!result.ok) throw "Local account write failed";
      receipt = "account-written";
      operation = undefined;
    }
  }
  if (write) {
    if (write.failed() || write.conflict()) throw "Local node write failed";
    if (write.done()) {
      receipt = "node-written";
      write = undefined;
    }
  }
  const visible: Record<
    string,
    { x: number; y: number; width: number; height: number }
  > = {};
  for (const id of ids) {
    const box = bounds(id);
    if (box && box.width > 0 && box.height > 0) visible[id] = box;
  }
  const current = JSON.stringify({
    owner: accountOwner.value,
    status: accountStatus.value,
    node: selectedScope()?.node ?? "",
    tab: tab.value,
    running: practiceRunning(),
    mini: miniPlayer.value,
    receipt,
    tick: Math.floor(time / 1000),
    reminders: {
      enabled: reminderEngine().options.enabled,
      reading: reminderEngine().options.reading,
      mode: reminderEngine().mode,
      modeUntil: reminderEngine().modeUntil,
      status: reminderStatus(),
      identity: accountKey(),
      limit: reminderEngine().options.timers[0].limit,
      index: reminderIndex(),
      active: Math.floor(reminderEngine().timers[0].active / 1000),
      natural: reminderEngine().timers[0].natural,
      taken: reminderEngine().timers[0].taken,
      skipped: reminderEngine().timers[0].skippedCount,
      dailyTaken: reminderEngine().timers[2].taken,
      dailyActive: reminderEngine().timers[2].active
    },
    firstDay:
      tab.value === "habits"
        ? handleRequest({ mode: 3, command: "web:first-day-x" }).reply
        : "",
    visible
  });
  if (current !== last) {
    print("BREEZE_STATE " + current);
    last = current;
  }
  return false;
}

export default (
  <window
    title="Breeze isolated session navigation"
    w={720}
    h={760}
    onCloseRequest={closeBreezeWindow}
  >
    <main onFrame={observe}>
      <App />
      <div style="position:fixed;top:0;right:0;z-index:30000;display:flex">
        <div style="display:flex" onClick={() => true}>
          <button id="fixture-lumi" onClick={() => {
            receipt = JSON.stringify([readLumiTool("read_habits", {}), readLumiTool("read_routines", {})]);
            return true;
          }}>Read</button>
          <div id="fixture-card-icon">+</div>
          <button disabled id="fixture-disabled" onClick={() => true}>Off</button>
          <div id="fixture-explicit" style="cursor:col-resize">Resize</div>
        </div>
      </div>
      <div style="position:fixed;bottom:84px;left:0;z-index:30000;display:flex;gap:2px">
        <button
          id="fixture-start"
          onClick={() => {
            selectTab("practice");
            if (!startExercise("meditation")) throw "Practice did not start";
            return true;
          }}
        >
          Start
        </button>
        <button
          id="fixture-create"
          onClick={() => {
            const session = accountSession();
            if (!session || session.owner) throw "Expected a guest account";
            receipt = "pending-account";
            operation = session.store.create("", false);
            return true;
          }}
        >
          Create
        </button>
        <button
          id="fixture-signout"
          onClick={() => {
            const session = accountSession();
            if (!session || !session.owner) throw "Expected a local account";
            receipt = "pending-account";
            operation = session.store.signOut(session.owner);
            return true;
          }}
        >
          Sign out
        </button>
        <button id="fixture-node" onClick={() => changeNode(false)}>
          Node
        </button>
        <button id="fixture-original-node" onClick={() => changeNode(true)}>
          Original
        </button>
        <button id="fixture-habits" onClick={() => selectTab("habits")}>
          Habits
        </button>
        <button id="fixture-reminders" onClick={() => openPage("breaks")}>
          Reminders
        </button>
      </div>
    </main>
  </window>
);

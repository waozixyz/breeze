// Production shell for private Linux tests and disposable Android test installs.
import { iconChoice, readIcon, selectIcon } from "../src/launch/controls";
import { practiceStartId, runningPractice } from "waozi/practice/embedded";
import { checkListsBackup } from "./lists-session";
import { bounds, print, viewport } from "ziran";
import { orientationOn, setOrientation } from "../src/profile/display";
import { documents } from "ziran/storage/documents";
import { rows, showReminders, supported } from "../src/reminders/controller";
import { askToClear } from "../src/profile/clear-data";
import { selectTab, guideOpen } from "../src/shell/state";
import { syncEnabled, syncNotice, syncPage } from "../src/sync/settings";
import { apps } from "../src/sync/remote";
import { App } from "../app";
import { openPage, accountKey, editing, grid, page, pins } from "../src/navigation/launcher-state";
import { openExport, openImport } from "../src/profile/backup";
import {
  amount,
  missing,
  notice,
  phase,
  preview,
  selected,
  progress
} from "../src/backup/state";
import { createKeys } from "ziran/mesh/keys";
import { generate, publicKey, sign, verify } from "ziran/mldsa44/keys";
import { accountLocal, accountSession } from "waozi/entity/profile";

const mode = documents("breeze").read("backup-case").text;
// Local clearing restarts the app with no test command or saved guide.
const display = mode?.startsWith("display-") ?? false;
let started = false;
let signedInAt = 0;
let verifyRetained: (() => string) | undefined;
let last = "";
let overlapChecked = false;
let change:
  | ReturnType<NonNullable<ReturnType<typeof accountSession>>["store"]["create"]>
  | undefined;
function observe(time: number) {
  // Allow the initial signed-in services to bind before opening a picker.
  if (!started && (mode === "import" || mode === "export") && accountSession()?.owner) {
    if (!signedInAt) signedInAt = Date.now();
    if (Date.now() - signedInAt < 2500) return true;
  }
  if (!started && time > 400 && accountKey()) {
    started = true;
    if (display) {
      if (mode !== "display-saved" && !setOrientation(Number(mode?.slice(8)))) {
        throw new Error("orientation request refused");
      }
    } else if (mode === "launch" || mode === "change-icon") {
      if (!readIcon()) throw new Error("no launcher service");
      if (mode === "change-icon" && !selectIcon(1 - iconChoice.value)) throw new Error("icon change failed");
    }
    else if (mode === "diary" || mode === "picture") selectTab("diary");
    else if (mode === "apps") openPage("apps");
    else if (mode === "habits") selectTab("habits");
    else if (mode) openPage("account");
    if (mode === "lan-import" && !accountSession()?.owner) {
      const generated = createKeys({ generate, publicKey, sign, verify });
      if (!generated.ok) throw new Error("fixture key generation failed");
      change = accountSession()?.store.select(generated.keys, {
        expectedOwner: "", keepProfile: false, created: false, localOnly: true
      });
    }
    if (mode === "sync" && !accountSession()?.owner)
      change = accountSession()?.store.create("", false);
    if ((mode === "join" || mode === "retained") && !accountSession()?.owner) {
      const fixture = documents("diary-photo-sync-test");
      const { origin } = JSON.parse(fixture.read("control.json").text);
      if (origin !== "http://127.0.0.1:19467") throw new Error("private node required");
      const keys = JSON.parse(fixture.read("fixture-keys.json").text);
      const store = accountSession()?.store;
      if (mode === "retained") {
        // Open a different, local account to activate the device vault. No
        // selection here may use the old identity that the test is checking.
        change = store?.create("", false);
        verifyRetained = () => {
          const saved = store?.retained(keys.accountId);
          return !saved ? "missing" : saved.keys.privateKey === keys.privateKey ? "same" : "different";
        };
      } else {
        change = store?.select(keys, {
          expectedOwner: "",
          keepProfile: false,
          created: false,
          node: origin
        });
      }
    }
    if (mode === "lists-check") checkListsBackup();
    if (mode === "clear") askToClear();
    if (mode === "export") openExport();
    if (mode === "import" || mode === "switch") openImport();
  }
  if (mode === "switch" && phase.value === "import" && !change)
    change = accountSession()?.store.create("", false);
  change?.poll();
  if (mode === "upgrade" && started && supported.value) showReminders();
  const confirm = bounds("breeze-backup-confirm");
  // A second action must leave the original transfer and its selection intact.
  if (!overlapChecked && confirm && (mode === "export" || mode === "import")) {
    overlapChecked = true;
    askToClear();
    if (mode === "export") openImport();
    else openExport();
  }
  const habits = bounds("breeze-backup-habits");
  const state = JSON.stringify({
    launcher: mode === "apps" && started ? {
      editing: editing.value, grid: grid.value, pins: pins.value,
      more: bounds("breeze-open-more"), page: page.value,
      lumi: bounds("breeze-open-lumi"), habits: bounds("breeze-open-habits"),
      edit: bounds("breeze-edit-apps"), done: bounds("breeze-edit-done"),
      pin: bounds("breeze-pin-lists"), layout: bounds("breeze-layout")
    } : undefined,
    display: display && started ? {
      mode: orientationOn.value, width: viewport().width, height: viewport().height
    } : undefined,
    launch: started && (mode === "launch" || mode === "change-icon") ? {
      icon: iconChoice.value, practice: runningPractice(0) ?? "", home: practiceStartId()
    } : undefined,
    yoga: mode === "launch" && started && runningPractice(0) ? {
      width: viewport().width, height: viewport().height,
      stage: bounds("practice-salutation-stage"),
      pause: bounds("practice-salutation-pause"),
      skip: bounds("practice-salutation-skip"),
      previous: bounds("practice-salutation-back"),
      cancel: bounds("practice-salutation-exit-cancel"),
      discard: bounds("practice-salutation-exit-discard")
    } : undefined,
    listsChecked: mode === "lists-check" && started,
    reminders: mode === "upgrade" ? {
      supported: supported.value, rows: rows.value,
      button: bounds("breeze-reminder-0-practice")
    } : undefined,
    pairing: mode?.startsWith("lan") ? {
      send: bounds("entity-direct-add-device"),
      local: accountLocal.value,
      enabled: apps.filter(syncEnabled),
      receive: bounds("entity-direct-pair-device"),
      relay: bounds("entity-pair-device"),
      submit: bounds("entity-pair-continue"),
      back: bounds("entity-pair-back")
    } : undefined,
    joined: mode === "join" && !!accountSession()?.owner,
    retained: verifyRetained?.(),
    vaultReady: mode === "retained" ? accountSession()?.store.pin().available : undefined,
    sync:
      mode === "sync"
        ? {
            enabled: apps.filter(syncEnabled),
            page: syncPage.value,
            notice: syncNotice.value,
            open: bounds("breeze-data-sync"),
            diary: bounds("breeze-sync-diary"),
            save: bounds("breeze-sync-save"),
            clear: bounds("breeze-sync-clear"),
            all: bounds("breeze-sync-all"),
            removeLists: bounds("breeze-remove-lists"),
            next: bounds("breeze-sync-next"),
            cancel: bounds("breeze-sync-cancel"),
            confirm: bounds("breeze-sync-confirm")
          }
        : undefined,
    addPhoto: mode === "picture" ? bounds("diary-photos") : undefined,
    editor: mode === "diary" ? bounds("diary-entry-text") : undefined,
    overlapChecked,
    phase: phase.value,
    notice: notice.value,
    preview: preview.value,
    amount: amount.value,
    missing: missing.value,
    progress: progress.value,
    cancelImport: bounds("breeze-backup-progress-action"),
    checked: selected.habits.value,
    diary: bounds("breeze-backup-diary"),
    practice: bounds("breeze-backup-practice"),
    lists: bounds("breeze-backup-lists"),
    routines: bounds("breeze-backup-routines"),
    clear: bounds("breeze-clear-data-confirm"),
    guide: guideOpen.value,
    saved: bounds("breeze-data-cleared"),
    data: bounds("breeze-data"),
    confirm,
    habits
  });
  if (last !== state) {
    print("BACKUP " + state);
    if (mode) documents("breeze").write("test-observation", state);
    last = state;
  }
  return !started || display || mode === "picture" || mode === "upgrade" || !!verifyRetained || mode === "join" || mode === "sync" || !!mode?.startsWith("lan") || phase.value !== "idle";
}
export default (
  <window title="Isolated Breeze backup" w={720} h={760}>
    <main onFrame={observe}>
      <App />
    </main>
  </window>
);

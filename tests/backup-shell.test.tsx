// The production shell and file chooser. Run only through check-backup.py in private-app.
import { bounds, print } from "ziran";
import { documents } from "ziran/storage/documents";
import { App } from "../app";
import { openPage, accountKey } from "../src/navigation/launcher-state";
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
import { accountSession } from "waozi/entity/profile";

const mode = documents("breeze").read("backup-case").text;
if (!mode) throw "Run the isolated backup check";
let started = false;
let last = "";
let change:
  | ReturnType<NonNullable<ReturnType<typeof accountSession>>["store"]["create"]>
  | undefined;
function observe(time: number) {
  if (!started && time > 400 && accountKey()) {
    started = true;
    openPage("account");
    if (mode === "export") openExport();
    if (mode === "import" || mode === "switch") openImport();
  }
  if (mode === "switch" && phase.value === "import" && !change)
    change = accountSession()?.store.create("", false);
  change?.poll();
  const confirm = bounds("breeze-backup-confirm");
  const habits = bounds("breeze-backup-habits");
  const state = JSON.stringify({
    phase: phase.value,
    notice: notice.value,
    preview: preview.value,
    amount: amount.value,
    missing: missing.value,
    progress: progress.value,
    checked: selected.habits.value,
    diary: bounds("breeze-backup-diary"),
    practice: bounds("breeze-backup-practice"),
    lists: bounds("breeze-backup-lists"),
    confirm,
    habits
  });
  if (last !== state) {
    print("BACKUP " + state);
    last = state;
  }
  return !started || phase.value !== "idle";
}
export default (
  <window title="Isolated Breeze backup" w={720} h={760}>
    <main onFrame={observe}>
      <App />
    </main>
  </window>
);

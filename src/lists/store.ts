import { signal } from "ziran";
import {
  documents,
  type DocumentWrite,
  type DocumentVersion
} from "ziran/storage/documents";
import { accountKey, owner } from "../navigation/launcher-state";
import { decodeLists, originalLists, type TaskList } from "./model";

const local = documents("breeze-lists");
const pending: DocumentWrite[] = [];
let observed: DocumentVersion | undefined;
export const lists = signal<TaskList[]>([]);
export const scope = signal("");
export const failed = signal(false);
export const undo = signal<TaskList[] | undefined>(undefined);
export const selected = signal("");
export const draft = signal("");
export const mode = signal("");
export const name = signal("");
export const note = signal("");
export const priority = signal("");
export const expanded = signal(true);

function reset() {
  mode.value = "";
  draft.value = "";
  name.value = "";
  note.value = "";
  priority.value = "";
  selected.value = "";
  undo.value = undefined;
  expanded.value = true;
}

export function choose(id: string) {
  selected.value = id;
  mode.value = "";
  draft.value = "";
}

export function pollLists(): boolean {
  const key = accountKey();
  if (key !== owner.value) {
    return false;
  }
  if (scope.value !== key) {
    reset();
    lists.value = [];
    scope.value = key;
    observed = undefined;
    failed.value = false;
  }
  let changed = false;
  for (let index = pending.length - 1; index >= 0; index--) {
    const write = pending[index];
    if (write.done()) {
      pending.splice(index, 1);
    } else if (write.failed() || write.conflict()) {
      pending.splice(index, 1);
      failed.value = true;
      changed = true;
    }
  }
  if (!key || failed.value || observed !== undefined) {
    return changed;
  }
  if (local.failed()) {
    failed.value = true;
    return true;
  }
  if (!local.ready() || pending.length) {
    return changed;
  }
  const read = local.read(key);
  const entries = read.missing
    ? originalLists()
    : read.ok
      ? decodeLists(read.text)
      : undefined;
  if (!entries) {
    failed.value = true;
    return true;
  }
  observed = read.missing ? { missing: true } : { text: read.text };
  lists.value = entries.length ? entries : [{ id: "inbox", name: "", tasks: [] }];
  if (read.missing && entries.length) {
    save(entries, false);
  }
  return true;
}

export function save(next: TaskList[], deleting: boolean): boolean {
  if (!observed || !scope.value || scope.value !== accountKey() || failed.value) {
    return false;
  }
  const text = JSON.stringify({ version: 1, lists: next });
  const write = local.writeIf(scope.value, text, observed);
  if (!write || write.failed()) {
    failed.value = true;
    return false;
  }
  pending.push(write);
  observed = { text };
  undo.value = deleting ? lists.value : undefined;
  lists.value = next;
  return true;
}

/** Resolve a host request only after its document write settles. */
export function listWriteResult(key: string, success: string): string {
  if (key !== accountKey() || key !== scope.value) {
    return "unavailable";
  }
  pollLists();
  if (failed.value) {
    return "failed";
  }
  return pending.length ? "" : success;
}

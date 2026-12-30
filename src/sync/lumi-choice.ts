import { parseJson } from "ziran";
import { isObject } from "ziran/json/json";
import { createInbox } from "ziran/sync/inbox";
import type { AccountSyncStore, Upload } from "waozi/entity/inbe-sync";

const collection = "private.inbe.v1.app-preferences";
const id = "lumi.breeze.agreement";
export const accepts = (table: string, key: unknown) => table === collection && key === id;
interface Choice {
  value: string;
  stamp: number;
  pending: boolean;
  since: number;
}

// Only the versioned decision travels over the encrypted account stream.
// Keep the cursor and outstanding change together across restarts.
export function choiceStore(initial: Choice, persist: (next: Choice) => boolean) {
  let state = initial;
  function commit(next: Choice) {
    if (!persist(next)) return false;
    state = next;
    return true;
  }
  function save(value: string) {
    return commit({ value, stamp: Math.max(Date.now(), state.stamp + 1),
      pending: true, since: state.since });
  }
  function writes(): Upload[] {
    return state.pending ? [{ sequence: 1, collection, id, updated_at: state.stamp,
      deleted_at: 0, note_bytes: 0, document: JSON.stringify({ choice: state.value }) }] : [];
  }
  const store: AccountSyncStore = {
    uploads: () => ({ status: "ok", writes: writes() }),
    startSync: (upload) => {
      const since = state.since;
      const inbox = createInbox(since);
      if (!inbox) return { status: "invalid", exchange: undefined };
      const sent = upload ? writes() : [];
      return { status: "ok", exchange: {
        request: () => {
          const { cursor, complete } = inbox.progress();
          return { since, cursor, complete, writes: cursor ? [] : sent };
        },
        stage: (cursor, page) => inbox.stage(cursor, page) ? "ok" : "invalid",
        finish: () => {
          if (!inbox.progress().complete) return "invalid";
          const next = { ...state, since: inbox.progress().version };
          if (sent.length && sent[0].updated_at === next.stamp) next.pending = false;
          for (const row of inbox.records()) {
            if (!accepts(row.collection, row.id) || row.updated_at < next.stamp) continue;
            const data = parseJson(row.document).value;
            const value = row.deleted_at || !isObject(data) || typeof data.choice !== "string"
              ? "later" : data.choice;
            if (row.updated_at === next.stamp && next.value === "later" && value !== "later") continue;
            next.value = value;
            next.stamp = row.updated_at;
            next.pending = false;
          }
          return JSON.stringify(next) === JSON.stringify(state) || commit(next) ? "ok" : "invalid";
        }
      }};
    }
  };
  return { store, save, read: () => state };
}

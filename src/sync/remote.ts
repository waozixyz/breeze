import {
  accountSync,
  type AccountSyncStore,
  type Upload,
  type Request
} from "waozi/entity/inbe-sync";
import type { AccountKeys } from "ziran/mesh/keys";
import type { DocumentStorage } from "ziran/storage/documents";
import { createInbox, type Page } from "ziran/sync/inbox";

export const apps = ["diary", "practice", "habits", "lists", "routines"] as const;
export type AppId = (typeof apps)[number];
const habits = [
  "habits",
  "habit-days",
  "habit-entries",
  "habit-changes",
  "habit-rewards",
  "habit-coins",
  "habit-settings"
];

// The node returns a shared stream. Never clear a whole namespace or the Entity
// photo library. Only the app's own records may receive deletion markers.
export function belongsTo(collection: string, id: unknown): AppId | undefined {
  if (typeof id !== "string" || !id || !collection.startsWith("private.inbe.v1."))
    return undefined;
  const table = collection.slice("private.inbe.v1.".length);
  if (
    table === "cells" &&
    (id.startsWith("cell.diary.file.") || id.startsWith("cell.diary.chunk."))
  )
    return "diary";
  if (table === "media" && id.startsWith("cell.media.") && id.length === 75) {
    for (let i = 11; i < id.length; i++) {
      if (!"0123456789abcdef".includes(id[i])) return undefined;
    }
    return "diary";
  }
  if (
    table === "sessions" ||
    (table === "achievements" &&
      (id === "notification_achievements" || id.startsWith("cell.achievement.award.")))
  )
    return "practice";
  if (["routines-revisions", "routines-runs", "routines-actions", "routines-dismissals"].includes(table))
    return "routines";
  if (habits.includes(table)) return "habits";
  if (table === "elist-lists" || table === "elist-items") return "lists";
  return undefined;
}

// Take one snapshot before sending anything. Never feed these pages into the
// device's local stores. Read the server again before reporting success.
export function removalStore(selected: readonly AppId[]) {
  const allowed = new Set(selected);
  function accepts(collection: string, id: unknown) {
    const app = belongsTo(collection, id);
    return app !== undefined && allowed.has(app);
  }
  let stage = "scan";
  let version = 0;
  const pending: Upload[] = [];
  let sent = 0;
  const store: AccountSyncStore = {
    uploads: (limit) => ({ status: "ok", writes: pending.slice(sent, sent + limit) }),
    startSync: (upload) => {
      const since = stage === "send" ? version : 0;
      const inbox = createInbox(since);
      if (!inbox || !allowed.size || stage === "done" || stage === "failed")
        return { status: "invalid", exchange: undefined };
      const batch = upload && stage === "send" ? pending.slice(sent, sent + 16) : [];
      const request = (): Request => {
        const progress = inbox.progress();
        return {
          since,
          cursor: progress.cursor,
          complete: progress.complete,
          writes: progress.cursor ? [] : batch
        };
      };
      return {
        status: "ok",
        exchange: {
          request,
          stage: (cursor: string, page: Page) =>
            inbox.stage(cursor, page) ? "ok" : "invalid",
          finish: () => {
            if (!inbox.progress().complete) return "invalid";
            version = inbox.progress().version;
            if (stage === "send") {
              sent += batch.length;
              if (sent === pending.length) stage = "verify";
              return "ok";
            }
            const now = Date.now();
            for (const row of inbox.records()) {
              if (!accepts(row.collection, row.id) || row.deleted_at > 0) continue;
              if (stage === "verify") {
                stage = "failed";
                return "ok";
              }
              // Equal timestamps can replace the snapshot, never a newer edit.
              const stamp = row.updated_at;
              pending.push({
                sequence: pending.length + 1,
                collection: row.collection,
                id: row.id,
                updated_at: stamp,
                deleted_at: Math.floor(now / 1000),
                note_bytes: 0,
                document: ""
              });
            }
            stage = stage === "scan" && pending.length ? "send" : "done";
            return "ok";
          }
        }
      };
    }
  };
  return { store, accepts, stage: () => stage, count: () => sent };
}

export function removeRemote(
  node: string,
  keys: AccountKeys,
  storage: DocumentStorage,
  selected: readonly AppId[],
  current: () => boolean
) {
  const removal = removalStore(selected);
  let failed = false;
  let last = Date.now();
  const sync = accountSync(
    node,
    keys,
    storage,
    removal.store,
    current,
    (error) => {
      failed = error;
      last = Date.now();
    },
    {
      accepts: removal.accepts,
      requirePageEnvelope: true,
      progress: () => {
        last = Date.now();
      }
    }
  );
  sync.request();
  let verifying = false;
  return {
    stop: sync.stop,
    count: removal.count,
    step: () => {
      if (!current() || Date.now() - last > 60000) return "failed";
      sync.frame();
      if (failed) return "failed";
      if (removal.stage() === "verify" && !verifying) {
        verifying = true;
        sync.request();
      }
      return removal.stage();
    }
  };
}

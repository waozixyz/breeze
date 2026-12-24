import { service } from "ziran";
import { openReadOnly } from "ziran/sqlite/sqlite";
import type { OldRows } from "waozi/lists/backup";
import { accountKey } from "../navigation/launcher-state";
import { legacyLocalUser } from "../migration/legacy";
import { readLegacyLists } from "./legacy";
export { decodeLists } from "waozi/lists/model";
export type { Task, TaskList } from "waozi/lists/model";

// Read the selected user's rows, including deleted ones. Older installs may
// already have completed the one-time Practice migration before Lists was
// installed.
const source = service("breeze-legacy");

export function originalLists(): OldRows | undefined {
  const root = source("snapshot");
  if (root === undefined || root === "missing") {
    return { lists: [], tasks: [] };
  }
  if (!root.startsWith("/")) {
    return undefined;
  }
  try {
    const db = openReadOnly(root, "snapshot.db");
    try {
      if (!db.ready()) {
        return undefined;
      }
      const tables = db.query(
        "SELECT name FROM sqlite_master WHERE type='table' AND name IN ('elist_items','elist_lists')",
        [],
      );
      if (!tables.length) {
        return { lists: [], tasks: [] };
      }
      if (tables.length !== 2) {
        return undefined;
      }
      const users = db.query(
        "SELECT id,created_at FROM users WHERE kind='local' ORDER BY created_at,id LIMIT 2",
        [],
      );
      if (
        !users.length ||
        typeof users[0].id !== "string" ||
        (users.length > 1 && users[0].created_at === users[1].created_at)
      ) {
        return undefined;
      }
      const user = users[0].id;
      const meta = db.query(
        "SELECT value FROM meta WHERE key='sync_data_owner_public_id'",
        [],
      );
      const owner = meta.length ? meta[0].value : "";
      if (typeof owner !== "string") {
        return undefined;
      }
      if (
        owner ? accountKey() !== "owner-" + owner : user !== legacyLocalUser()
      ) {
        return { lists: [], tasks: [] };
      }
      return readLegacyLists(db, user);
    } finally {
      db.close();
    }
  } catch {
    return undefined;
  } finally {
    source("release");
  }
}

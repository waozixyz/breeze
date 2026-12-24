import type { Database } from "ziran/sqlite/sqlite";
import type { OldRows } from "waozi/lists/backup";

// Reads the elist rows of one user from an older database, including deleted
// ones, in query order. One malformed or duplicated row fails the whole read.
export function readLegacyLists(
  db: Database,
  user: string,
): OldRows | undefined {
  const lists: OldRows["lists"] = [];
  const ids = new Set<string>();
  for (const row of db.query(
    "SELECT id,title,sort_order,updated_at,deleted_at FROM elist_lists WHERE user_id=? ORDER BY sort_order,id",
    [user],
  )) {
    if (
      typeof row.id !== "string" ||
      !row.id ||
      typeof row.title !== "string" ||
      typeof row.sort_order !== "number" ||
      !Number.isFinite(row.sort_order) ||
      typeof row.updated_at !== "number" ||
      !Number.isFinite(row.updated_at) ||
      typeof row.deleted_at !== "number" ||
      !Number.isFinite(row.deleted_at) ||
      ids.has(row.id)
    ) {
      return undefined;
    }
    ids.add(row.id);
    lists.push({
      id: row.id,
      title: row.title,
      sort_order: row.sort_order,
      updated_at: row.updated_at,
      deleted_at: row.deleted_at,
    });
  }
  const tasks: OldRows["tasks"] = [];
  ids.clear();
  for (const row of db.query(
    "SELECT id,list_id,title,comment,done,sort_order,updated_at,deleted_at FROM elist_items WHERE user_id=? ORDER BY sort_order,id",
    [user],
  )) {
    if (
      typeof row.id !== "string" ||
      !row.id ||
      typeof row.list_id !== "string" ||
      !row.list_id ||
      typeof row.title !== "string" ||
      typeof row.comment !== "string" ||
      (row.done !== 0 && row.done !== 1) ||
      typeof row.sort_order !== "number" ||
      !Number.isFinite(row.sort_order) ||
      typeof row.updated_at !== "number" ||
      !Number.isFinite(row.updated_at) ||
      typeof row.deleted_at !== "number" ||
      !Number.isFinite(row.deleted_at) ||
      ids.has(row.id)
    ) {
      return undefined;
    }
    ids.add(row.id);
    tasks.push({
      id: row.id,
      list_id: row.list_id,
      title: row.title,
      comment: row.comment,
      done: row.done === 1,
      sort_order: row.sort_order,
      updated_at: row.updated_at,
      deleted_at: row.deleted_at,
    });
  }
  return { lists, tasks };
}

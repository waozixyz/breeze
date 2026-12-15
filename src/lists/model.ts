import { parseJson, service } from "ziran";
import { isObject } from "ziran/json/json";
import { openReadOnly } from "ziran/sqlite/sqlite";
import { accountKey } from "../navigation/launcher-state";
import { legacyLocalUser } from "../migration/legacy";

export interface Task {
  id: string;
  title: string;
  note: string;
  done: boolean;
}

export interface TaskList {
  id: string;
  name: string;
  tasks: Task[];
}

export function decodeLists(text: string): TaskList[] | undefined {
  const root = parseJson(text).value;
  if (!isObject(root) || root.version !== 1 || !Array.isArray(root.lists)) {
    return undefined;
  }
  const lists: TaskList[] = [];
  for (const list of root.lists) {
    if (
      !isObject(list) ||
      typeof list.id !== "string" ||
      !list.id ||
      typeof list.name !== "string" ||
      !Array.isArray(list.tasks)
    ) {
      return undefined;
    }
    const tasks: Task[] = [];
    for (const item of list.tasks) {
      if (
        !isObject(item) ||
        typeof item.id !== "string" ||
        !item.id ||
        typeof item.title !== "string" ||
        typeof item.note !== "string" ||
        typeof item.done !== "boolean"
      ) {
        return undefined;
      }
      tasks.push({ id: item.id, title: item.title, note: item.note, done: item.done });
    }
    lists.push({ id: list.id, name: list.name, tasks });
  }
  return lists;
}

// Read only the selected user's live rows. Older installs may already have
// completed the one-time Practice migration before Lists was installed.
const source = service("breeze-legacy");

export function originalLists(): TaskList[] | undefined {
  const root = source("snapshot");
  if (root === undefined || root === "missing") {
    return [];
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
        []
      );
      if (!tables.length) {
        return [];
      }
      if (tables.length !== 2) {
        return undefined;
      }
      const users = db.query(
        "SELECT id,created_at FROM users WHERE kind='local' ORDER BY created_at,id LIMIT 2",
        []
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
        []
      );
      const owner = meta.length ? meta[0].value : "";
      if (typeof owner !== "string") {
        return undefined;
      }
      if (owner ? accountKey() !== "owner-" + owner : user !== legacyLocalUser()) {
        return [];
      }
      const lists: TaskList[] = [];
      const byId: Record<string, TaskList> = {};
      for (const row of db.query(
        "SELECT id,title FROM elist_lists WHERE user_id=? AND deleted_at=0 ORDER BY sort_order,id",
        [user]
      )) {
        if (typeof row.id !== "string" || !row.id || typeof row.title !== "string") {
          return undefined;
        }
        const item: TaskList = { id: row.id, name: row.title, tasks: [] };
        lists.push(item);
        byId["$" + item.id] = item;
      }
      for (const row of db.query(
        "SELECT id,list_id,title,comment,done FROM elist_items WHERE user_id=? AND deleted_at=0 ORDER BY sort_order,id",
        [user]
      )) {
        if (
          typeof row.id !== "string" ||
          !row.id ||
          typeof row.list_id !== "string" ||
          typeof row.title !== "string" ||
          typeof row.comment !== "string"
        ) {
          return undefined;
        }
        const parent = byId["$" + row.list_id];
        if (parent) {
          parent.tasks.push({
            id: row.id,
            title: row.title,
            note: row.comment,
            done: row.done === 1
          });
        }
      }
      return lists;
    } finally {
      db.close();
    }
  } catch {
    return undefined;
  } finally {
    source("release");
  }
}

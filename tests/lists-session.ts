import { createBreezeLists } from "../src/lists/background";
import { print } from "ziran";
import { listsInBackup, readListsArchive } from "waozi/lists/backup";
import type { TaskList } from "waozi/lists/model";

function check(value: boolean, label: string): void {
  if (!value) throw label;
}

export function checkListsBackup(): void {
  // One namespace per run: the document storage persists between processes.
  const namespace = "lists-backup-test-" + Date.now();
  let guest = true;
  const session = createBreezeLists({
    namespace,
    scope: () => (guest ? undefined : "local-test")
  });
  const {
    lists,
    pollLists,
    save,
    exportLists,
    previewLists,
    importLists,
    listWriteResult
  } = session;

  // Settle a conditional write the way the backup window does.
  function settle(key: string): string {
    let result = "";
    for (let frames = 0; frames < 500 && result === ""; frames++) {
      result = listWriteResult(key, "done");
    }
    return result;
  }

  const first: TaskList[] = [
    {
      id: "l1",
      name: "Trip",
      tasks: [
        { id: "t1", title: "Pack", note: "boots", done: false },
        { id: "t2", title: "Book", note: "", done: true }
      ]
    }
  ];

  // Without a scope nothing is readable or writable.
  pollLists();
  check(exportLists("local-test") === undefined, "guest export");
  const empty = { lists: [], tasks: [] };
  check(previewLists(empty, "local-test") === undefined, "guest preview");
  check(importLists(empty, "local-test") === undefined, "guest import");
  check(listWriteResult("other", "done") === "unavailable", "wrong key result");

  guest = false;
  check(!session.pollBackground(), "idle local session");
  check(session.scope.value === "", "unopened until needed");
  pollLists();
  session.draft.value = "in progress";
  session.pollBackground();
  check(session.draft.value === "in progress", "background retained draft");
  check(save(first, false), "save");
  check(settle("local-test") === "done", "settled");

  // The export is a version 2 archive of live rows with their clocks.
  const text = exportLists("local-test");
  check(typeof text === "string", "export");
  const parsed = readListsArchive(text!);
  if (parsed === undefined || Array.isArray(parsed)) throw "v2 shape";
  const mine = parsed;
  check(
    mine.lists.length === 1 &&
      mine.lists[0].id === "l1" &&
      mine.tasks.length === 2,
    "v2 rows"
  );
  check(
    listsInBackup(mine).lists === 1 && listsInBackup(mine).tasks === 2,
    "count v2"
  );
  check(JSON.parse(text!).version === 2, "version 2");

  // Wrong scopes stay unavailable with a store present.
  check(exportLists("other") === undefined, "wrong export");
  check(previewLists(mine, "other") === undefined, "wrong preview");
  check(importLists(mine, "other") === undefined, "wrong import");

  // Version 1 backups add what is missing, twice is nothing.
  const v1 = JSON.stringify({
    version: 1,
    lists: [
      {
        id: "l2",
        name: "Other",
        tasks: [{ id: "t3", title: "X", note: "", done: false }]
      }
    ]
  });
  const parsedOlder = readListsArchive(v1);
  if (parsedOlder === undefined || !Array.isArray(parsedOlder)) throw "v1 shape";
  const older = parsedOlder;
  check(listsInBackup(older!).lists === 1, "count v1");
  check(previewLists(older, "local-test")?.deleted === 0, "v1 preview");
  check(importLists(older, "local-test") === 2, "v1 import");
  check(settle("local-test") === "done", "v1 settled");
  check(importLists(older, "local-test") === 0, "v1 repeat");
  check(lists.value.length === 2, "both lists");

  // A local deletion after the backup wins; restore brings the row back.
  const kept = lists.value.map((list) =>
    list.id === "l1"
      ? { ...list, tasks: list.tasks.filter((task) => task.id !== "t1") }
      : list
  );
  check(save(kept, true), "delete");
  check(settle("local-test") === "done", "delete settled");
  const after = readListsArchive(exportLists("local-test")!);
  if (after === undefined || Array.isArray(after)) throw "deleted not exported";
  check(after.tasks.length === 2, "deleted not exported");
  check(previewLists(mine, "local-test")?.deleted === 1, "preview deleted");
  check(importLists(mine, "local-test", false) === 0, "deletion wins");
  check(
    !lists.value.some((list) =>
      list.tasks.some((task) => task.id === "t1")
    ),
    "still deleted"
  );
  check(importLists(mine, "local-test", true) === 1, "restore adds");
  check(settle("local-test") === "done", "restore settled");
  check(
    lists.value.some((list) =>
      list.tasks.some((task) => task.id === "t1" && task.note === "boots")
    ),
    "restored row"
  );

  // Damaged backups are refused.
  check(readListsArchive("{") === undefined, "damaged");

  // Losing the scope takes everything with it.
  guest = true;
  session.pollBackground();
  check(exportLists("local-test") === undefined, "scope lost");
  check(listWriteResult("local-test", "done") === "unavailable", "scope result");

  print("Lists backup session passed");
}

// Build with zx2exe. Pick a new ZIP in the save dialog, then the same file in Open.
import { close, print } from "ziran";
import { workspace } from "ziran/files/workspace";
import {
  exportFile,
  importStream,
  poll,
  type TransferResult,
} from "ziran/files/transfer";
import { create, open } from "ziran/zip/zip";
import {
  planLists,
  readListsArchive,
  writeListsArchive,
} from "waozi/lists/backup";

const folder = workspace("breeze-picker-test");
const now = 1750000000;
const first = planLists(
  { lists: new Map(), tasks: new Map(), next: 1 },
  [
    {
      id: "trip",
      name: "Trip",
      tasks: [{ id: "boots", title: "Pack boots", note: "", done: false }],
    },
  ],
  false,
  now,
).next;
const contents = writeListsArchive(first);
const path = "lists/lists.json";
const zip = create(folder.root(), "source.zip");
zip.writestr(path, contents);
zip.close();
const limit = 2147483647;
const picker = {
  title: "Export data",
  confirm: "Save",
  cancel: "Cancel",
  types: ["application/zip"],
};
function wait(start: TransferResult, done: () => void) {
  if (start.state !== "started") throw new Error(JSON.stringify(start));
  const id = start.id;
  const timer = setInterval(() => {
    const result = poll(id);
    if (result.state === "pending") return;
    clearInterval(timer);
    if (result.state !== "done") throw new Error(JSON.stringify(result));
    done();
  }, 30);
}
wait(
  exportFile(picker, folder.root(), "source.zip", "Breeze.zip", limit),
  () => {
    print("Windows export passed");
    const select = { ...picker, title: "Import data", confirm: "Open" };
    wait(importStream(select, folder.root(), "result.zip", limit), () => {
      const imported = open(folder.root(), "result.zip");
      const text = imported.readText(path);
      if (text !== contents) throw new Error("ZIP changed");
      const rows = readListsArchive(text);
      imported.close();
      if (!rows || Array.isArray(rows) || rows.tasks[0].updated_at !== now)
        throw new Error("Missing timestamp");
      const task = first.tasks.get("boots")!;
      first.tasks.set("boots", {
        ...task,
        deleted_at: now + 1,
        updated_at: now + 1,
      });
      const kept = planLists(first, rows, false, now + 2);
      if (
        kept.deleted !== 1 ||
        kept.added ||
        !kept.next.tasks.get("boots")?.deleted_at
      )
        throw new Error("Deletion lost");
      const restored = planLists(kept.next, rows, true, now + 3);
      if (
        restored.added !== 1 ||
        restored.next.tasks.get("boots")?.deleted_at !== 0 ||
        planLists(restored.next, rows, true, now + 4).added
      )
        throw new Error("Restore failed");
      folder.close();
      print("Windows picker round trip passed");
      close();
    });
  },
);

export default (
  <window title="Breeze recovery" w={420} h={300}>
    <div>Lists and ZIP recovery</div>
  </window>
);

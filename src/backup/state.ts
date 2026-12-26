import { routinesBackup } from "waozi/routines/v1";
import { Platform } from "react-native";
import { signal } from "ziran";
import {
  cancel,
  exportFile,
  importStream,
  poll,
  type TransferResult
} from "ziran/files/transfer";
import { workspace, type Workspace } from "ziran/files/workspace";
import { documents, type DocumentWrite } from "ziran/storage/documents";
import { open, type Archive } from "ziran/zip/zip";
import { formatUtc } from "ziran/time/utc";
import { accountKey } from "../navigation/launcher-state";
import { t } from "../i18n/locale";
import {
  contents,
  counts,
  filename,
  inspect,
  limits,
  merge,
  pack,
  type Access,
  type Inspection,
  type Choice
} from "./archive";
import { previewHabits } from "./preview";
import type { OlderBackup } from "./older";

export const phase = signal("idle");
export const progress = signal("");
export const notice = signal("");
export const amount = signal(0);
export const missing = signal(0);
export const preview = signal({
  diary: -1,
  practice: -1,
  habits: -1,
  lists: -1,
  routines: -1,
  photos: 0,
  photoBytes: 0,
  tracks: 0,
  trackBytes: 0,
  deleted: 0
});
export const selected = {
  diary: signal(true),
  practice: signal(true),
  habits: signal(true),
  lists: signal(true),
  routines: signal(true),
  photos: signal(true),
  music: signal(true),
  restore: signal(false)
};
const markers = documents("breeze");
let checked = "";
let connect: () => Access | undefined = () => undefined;
let language: () => number = () => 0;
let access: Access | undefined;
let folder: Workspace | undefined;
let transfer = -1;
let file: Archive | undefined;
let checking: Inspection | undefined;
let counting: ReturnType<Access["diary"]["countJob"]> | undefined;
let habitsPreview: ReturnType<typeof previewHabits> | undefined;
let diaryPreview: ReturnType<Access["diary"]["preview"]>;
let incoming: OlderBackup | undefined;
let writing: ReturnType<typeof pack> | undefined;
let reading: ReturnType<typeof merge> | undefined;
let marker: DocumentWrite | undefined;
let clearing = false;

export function connectBackup(source: () => Access | undefined, locale: () => number) {
  connect = source;
  language = locale;
}
export function busy() {
  return phase.value !== "idle";
}
export function running() {
  return (
    phase.value === "working" || phase.value === "saving" || phase.value === "picking"
  );
}

function end(message: string) {
  if (transfer >= 0) cancel(transfer);
  transfer = -1;
  writing?.stop();
  reading?.stop();
  writing = undefined;
  reading = undefined;
  diaryPreview = undefined;
  habitsPreview?.stop();
  habitsPreview = undefined;
  file?.close();
  file = undefined;
  folder?.close();
  folder = undefined;
  checking = undefined;
  counting = undefined;
  incoming = undefined;
  access = undefined;
  marker = undefined;
  clearing = false;
  progress.value = "";
  phase.value = "idle";
  notice.value = message;
}
export function cancelBackup() {
  if (busy()) {
    if (reading && !clearing) markers.remove("import");
    end("");
  }
}
function choose(info: ReturnType<typeof counts>, mode: string) {
  preview.value = info;
  selected.diary.value = info.diary >= 0;
  selected.practice.value = info.practice >= 0;
  selected.habits.value = info.habits >= 0;
  selected.lists.value = info.lists >= 0;
  selected.routines.value = info.routines >= 0;
  selected.photos.value = true;
  selected.music.value = true;
  selected.restore.value = false;
  phase.value = mode;
}
function picker(key: string) {
  return {
    title: t(language(), key),
    confirm: t(language(), key + "_button"),
    cancel: t(language(), "apps_cancel_button"),
    types: [
      "application/zip",
      "application/x-zip-compressed",
      "application/octet-stream"
    ]
  };
}
function receive(result: TransferResult) {
  if (result.state === "pending") return;
  if (result.state === "started") {
    transfer = result.id;
    return;
  }
  transfer = -1;
  if (result.state === "cancelled") {
    end("");
    return;
  }
  if (result.state === "error" || !access || !folder) {
    end("backup_failed");
    return;
  }
  if (phase.value === "saving") {
    end(result.state === "downloading" ? "backup_download" : "backup_saved");
    return;
  }
  try {
    const archive = open(folder.root(), filename, limits);
    file = archive;
    const data = inspect(access, archive, folder);
    if (data === "newer") {
      end("backup_newer");
      return;
    }
    if (!data) {
      end("backup_invalid");
      return;
    }
    checking = data;
    habitsPreview = previewHabits(access.habits, data.data, data.habitsReader);
    phase.value = "working";
  } catch {
    end("backup_invalid");
  }
}
function begin(importing: boolean) {
  if (busy()) return;
  missing.value = 0;
  amount.value = 0;
  notice.value = "";
  try {
    const source = connect();
    if (!source || !source.current()) {
      end("backup_failed");
      return;
    }
    const routines = routinesBackup();
    access = {
      ...source,
      routines,
      current: () => source.current() && (!routines || routines.current())
    };
    if (importing) {
      phase.value = "picking";
      const scratch = workspace("breeze-import");
      folder = scratch;
      receive(
        importStream(picker("backup_import"), scratch.root(), filename, limits.maxBytes)
      );
    } else {
      counting = source.diary.countJob();
      phase.value = "working";
    }
  } catch {
    end("backup_failed");
  }
}
export function startExport() {
  begin(false);
}
export function startImport() {
  begin(true);
}
export function confirmBackup() {
  const choice: Choice = {
    diary: selected.diary.value,
    practice: selected.practice.value,
    habits: selected.habits.value,
    lists: selected.lists.value,
    routines: selected.routines.value,
    photos: selected.photos.value,
    music: selected.music.value,
    restore: selected.restore.value
  };
  if (!choice.diary && !choice.practice && !choice.habits && !choice.lists && !choice.routines) return;
  if (!access?.current()) {
    end("backup_account");
    return;
  }
  try {
    if (phase.value === "export") {
      const scratch = workspace("breeze-export");
      folder = scratch;
      writing = pack(access, choice, scratch.root());
    } else if (phase.value === "import" && file && incoming) {
      // Never begin a write until the recovery marker itself is durable.
      marker = markers.write("import", JSON.stringify({ key: access.key, choice }));
      if (!marker) {
        end("backup_failed");
        return;
      }
      // This run owns the marker. Only a subsequent launch should report an interruption.
      checked = access.key;
      reading = merge(access, choice, file, incoming);
    } else return;
    phase.value = "working";
  } catch {
    end("backup_failed");
  }
}
function interrupted() {
  const key = accountKey();
  if (key === checked || !key || !markers.ready()) return false;
  checked = key;
  const record = markers.read("import");
  if (record.ok && !record.missing) {
    try {
      if (JSON.parse(record.text)?.key === key) {
        notice.value = "backup_interrupted";
        return true;
      }
    } catch {
      return false;
    }
  }
  return false;
}
// Browsers require a fresh gesture to open a save picker after a long export.
export function saveBackup() {
  if (phase.value !== "ready" || !folder) return;
  try {
    if (!access?.current()) {
      end("backup_account");
      return;
    }
    phase.value = "saving";
    const name = "breeze-" + formatUtc(Date.now()).slice(0, 10) + ".zip";
    receive(
      exportFile(
        picker("backup_export"),
        folder.root(),
        filename,
        name,
        limits.maxBytes
      )
    );
  } catch {
    end("backup_failed");
  }
}
export function backupFrame(): boolean {
  if (!busy()) return interrupted();
  try {
    if (!access?.current()) {
      end("backup_account");
      return true;
    }
    if (transfer >= 0) {
      receive(poll(transfer));
      return true;
    }
    if (counting) {
      const state = counting.step();
      if (state === "failed") end("backup_failed");
      else if (state === "done") {
        const info = counts(access, counting.result);
        counting = undefined;
        choose(info, "export");
      }
      return true;
    }
    if (checking) {
      const result = checking.verify?.() ?? "done";
      if (result === "working") {
        progress.value = checking.progress?.() ?? "";
        return true;
      }
      if (result === "failed") {
        end("backup_invalid");
        return true;
      }
      checking.verify = undefined;
      const state = habitsPreview?.step();
      if (state === "working") {
        progress.value = habitsPreview?.progress() ?? "";
        return true;
      }
      if (state !== "done") {
        end("backup_invalid");
        return true;
      }
      if (checking.data.diary) {
        if (!diaryPreview) diaryPreview = access.diary.preview(checking.data.diary);
        const planned = diaryPreview?.step();
        if (planned === "working") {
          progress.value = "";
          return true;
        }
        if (planned !== "done") {
          end("backup_failed");
          return true;
        }
      }
      const info = contents(access, checking.data, habitsPreview?.result(), diaryPreview?.plan());
      diaryPreview = undefined;
      habitsPreview = undefined;
      if (!info) {
        end("backup_failed");
        return true;
      }
      incoming = checking.data;
      checking = undefined;
      progress.value = "";
      choose(info, "import");
      return true;
    }
    if (marker) {
      if (marker.failed() || marker.conflict()) {
        end("backup_failed");
        return true;
      }
      if (!marker.done()) return true;
      marker = undefined;
      if (clearing) {
        end("backup_imported");
        return true;
      }
    }
    const job = writing ?? reading;
    if (!job || !folder) return false;
    const result = job.step();
    progress.value = job.progress();
    if (result === "working") return true;
    if (result === "failed") {
      if (reading) markers.remove("import");
      end("backup_failed");
      return true;
    }
    missing.value = job.missing();
    if (reading) {
      amount.value = reading.added();
      clearing = true;
      marker = markers.remove("import");
      if (!marker) end("backup_failed");
    } else {
      writing = undefined;
      phase.value = "ready";
      if (Platform.OS !== "web") saveBackup();
    }
    return true;
  } catch {
    end("backup_failed");
    return true;
  }
}

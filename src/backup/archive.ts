import type { routinesBackup } from "waozi/routines/v1";
import { byteLength } from "ziran/text/utf8";
import { parseJson } from "ziran";
import { isObject } from "ziran/json/json";
import type { Workspace } from "ziran/files/workspace";
import { create, type Archive } from "ziran/zip/zip";
import type { DiaryBackupAccess } from "waozi/diary/backup";
import { habitsInBackup, type HabitsBackupAccess, type HabitsPlan, type HabitsRead } from "waozi/habits/backup";
import type { PracticeBackupAccess } from "waozi/practice/backup";
import { listsInBackup, readListsArchive, type ListsBackup } from "waozi/lists/backup";
import type { ListsSession } from "waozi/lists/session";
import { olderBackup, type OlderBackup } from "./older";
import { percentage, runHabitsStep } from "./preview";
import version from "../version.txt";

export const limits = { maxBytes: 2147483647, maxEntries: 65535 };
export const filename = "breeze.zip";
const manifest = "manifest.json";
const listsFile = "lists/lists.json";
const routinesFile = "routines/routines.json";
const routinesLimit = 32 * 1024 * 1024;
const apps = ["diary", "practice", "habits", "lists", "routines"];
export interface Access {
  key: string;
  current: () => boolean;
  diary: DiaryBackupAccess;
  practice: PracticeBackupAccess;
  habits: HabitsBackupAccess;
  lists: ListsSession;
  routines?: ReturnType<typeof routinesBackup>;
}
export interface Choice {
  diary: boolean;
  practice: boolean;
  habits: boolean;
  lists: boolean;
  routines: boolean;
  photos: boolean;
  music: boolean;
  restore: boolean;
}
export function counts(access: Access, diary: ReturnType<DiaryBackupAccess["count"]>) {
  const practice = access.practice.count();
  return {
    diary: diary.days,
    photos: diary.photos,
    photoBytes: diary.photoBytes,
    practice: practice.sessions,
    tracks: practice.tracks,
    trackBytes: practice.trackBytes,
    habits: access.habits.count().habits,
    lists: listsInBackup(access.lists.lists.value).lists,
    routines: access.routines?.count() ?? -1,
    deleted: 0
  };
}
export function contents(
  access: Access,
  data: OlderBackup,
  h: HabitsPlan | undefined,
  d: ReturnType<DiaryBackupAccess["plan"]>
) {
  const { diary, habits, practice, lists } = data;
  const audio = [...(practice?.music ?? []), ...(practice?.sounds ?? [])];
  const p = practice && access.practice.plan(practice);
  if ((diary && !d) || (habits && !h) || (practice && !p)) return undefined;
  return {
    diary: diary?.days.length ?? -1,
    photos: diary?.photos.length ?? 0,
    photoBytes: diary?.photos.reduce((sum, photo) => sum + photo.size, 0) ?? 0,
    practice:
      practice?.rows.filter((row) => row.collection === "private.inbe.v1.sessions")
        .length ?? -1,
    tracks: audio.length,
    trackBytes: audio.reduce((sum, track) => sum + track.size, 0),
    habits: habits ? habitsInBackup(habits).habits : -1,
    lists: lists ? listsInBackup(lists).lists : -1,
    routines: data.routines?.count ?? -1,
    deleted:
      (d?.deleted ?? 0) +
      (p?.deleted ?? 0) +
      (h?.deleted ?? 0) +
      (lists ? access.lists.previewLists(lists, access.key)?.deleted ?? 0 : 0)
  };
}

type Step = "working" | "failed" | "done";
interface Part {
  step: () => Step;
  stop?: () => void;
  finish?: () => void;
  fraction?: () => number;
  pictures?: { photos: number; done: number };
}
// Start the next app only after the preceding app's durable write has settled.
function sequence(
  access: Access,
  parts: (() => Part)[],
  finish: () => void,
  abort: () => void
) {
  const total = parts.length;
  let active: Part | undefined;
  let state: Step = "working";
  function stop() {
    if (state === "working") {
      state = "failed";
      active?.stop?.();
      abort();
    }
  }
  function step(): Step {
    if (state !== "working") return state;
    if (!access.current()) {
      stop();
      return "failed";
    }
    try {
      if (!active) {
        const start = parts.shift();
        if (!start) {
          finish();
          state = "done";
          return state;
        }
        active = start();
      }
      const result = active.step();
      if (result === "failed") stop();
      if (result === "done") {
        active.finish?.();
        active = undefined;
      }
      return state;
    } catch {
      stop();
      return "failed";
    }
  }
  function progress() {
    if (active?.fraction) return percentage(active.fraction());
    const pictures = active?.pictures;
    return pictures && pictures.photos > 0
      ? String(pictures.done) + " / " + pictures.photos
      : String(total - parts.length) + " / " + total;
  }
  return { step, stop, progress };
}

export function pack(access: Access, choice: Choice, root: string) {
  const zip = create(root, filename, limits);
  const parts: (() => Part)[] = [];
  const saved: Record<string, number> = {};
  let missing = 0;
  if (choice.diary)
    parts.push(() => {
      const job = access.diary.write(zip, "diary/", choice.photos);
      return {
        pictures: job.progress,
        step: job.step,
        stop: job.stop,
        finish: () => {
          saved.diary = job.progress.days;
          missing = job.progress.missing;
        }
      };
    });
  if (choice.practice)
    parts.push(() => {
      saved.practice = access.practice.count().sessions;
      return { step: access.practice.write(zip, "practice/", choice.music) };
    });
  if (choice.habits)
    parts.push(() => {
      saved.habits = access.habits.count().habits;
      return access.habits.write(zip, "habits/");
    });
  if (choice.lists)
    parts.push(() => ({
      step: () => {
        const text = access.lists.exportLists(access.key);
        if (text === undefined) return "failed";
        const parsed = readListsArchive(text);
        if (!parsed) return "failed";
        saved.lists = listsInBackup(parsed).lists;
        zip.writestr(listsFile, text);
        return "done";
      }
    }));
  if (choice.routines)
    parts.push(() => ({
      step: () => {
        const text = access.routines?.exportBackup();
        if (!text || byteLength(text) > routinesLimit) return "failed";
        const count = access.routines?.count();
        if (count === undefined || count < 0) return "failed";
        saved.routines = count;
        zip.writestr(routinesFile, text);
        return "done";
      }
    }));
  const job = sequence(
    access,
    parts,
    () => {
      if (!Object.keys(saved).length) throw new Error("Empty selection");
      zip.writestr(
        manifest,
        JSON.stringify(
          {
            format: "breeze-export",
            version: 1,
            appVersion: version.trim(),
            created: Date.now(),
            apps: saved,
            missing
          },
          undefined,
          2
        ) + "\n"
      );
      zip.close();
    },
    zip.abort
  );
  return {
    step: job.step,
    stop: job.stop,
    missing: () => missing,
    progress: job.progress
  };
}

// open() has checked the central directory, sizes, path components and duplicate
// names. Verify even optional files before offering the first durable write.
export interface Inspection {
  habitsReader?: HabitsRead;
  data: OlderBackup;
  verify?: () => Step;
  progress?: () => string;
}
export function inspect(
  access: Access,
  archive: Archive,
  scratch: Workspace
): Inspection | "newer" | undefined {
  if (!archive.ready()) return undefined;
  const entries = archive.entries();
  if (!entries.some((e) => e.name === manifest)) {
    const data = olderBackup(archive);
    return data ? { data } : undefined;
  }
  const info = parseJson(archive.readText(manifest, 65536)).value;
  if (!isObject(info) || info.format !== "breeze-export") return undefined;
  if (typeof info.version === "number" && info.version > 1) return "newer";
  if (
    info.version !== 1 ||
    !isObject(info.apps) ||
    typeof info.missing !== "number" ||
    !Number.isSafeInteger(info.missing) ||
    info.missing < 0
  )
    return undefined;
  const chosen = Object.keys(info.apps);
  if (!chosen.length || chosen.some((key) => !apps.includes(key))) return undefined;
  const data: OlderBackup = { missing: info.missing };
  let habitsReader: HabitsRead | undefined;
  for (const key of chosen) {
    const count = info.apps[key];
    if (typeof count !== "number" || !Number.isSafeInteger(count) || count < 0)
      return undefined;
    if (key === "diary") data.diary = access.diary.read(archive, "diary/");
    if (key === "practice") {
      if (
        !["sessions.json", "awards.json", "settings.json", "sessions.csv"].every(
          (part) => entries.some((e) => e.name === "practice/" + part)
        )
      )
        return undefined;
      data.practice = access.practice.read(archive, "practice/");
    }
    if (key === "habits") habitsReader = access.habits.readJob(archive, "habits/");
    if (key === "routines") {
      const text = archive.readText(routinesFile, routinesLimit);
      if (access.routines?.preview(text) !== count) return undefined;
      data.routines = { text, count };
    }
    if (key === "lists")
      data.lists = readListsArchive(archive.readText(listsFile, 32 * 1024 * 1024));
    if (
      (key === "diary" && !data.diary) ||
      (key === "practice" && !data.practice) ||
      (key === "habits" && !habitsReader) ||
      (key === "lists" && !data.lists)
    )
      return undefined;
  }
  // Verify media and human-readable copies before offering the merge. Yield
  // between large files so the account guard and Cancel keep working.
  const sounds = data.practice?.sounds ?? [];
  const music = data.practice?.music ?? [];
  const tracks = new Set([...music, ...sounds].map((track) => "practice/" + track.file));
  if (
    music.some((track) => !track.file.startsWith("music/")) ||
    sounds.some((sound) => !sound.file.startsWith("sounds/")) ||
    tracks.size !== music.length + sounds.length
  )
    return undefined;
  const json = [
    "diary/diary.json",
    "habits/habits.json",
    listsFile,
    routinesFile,
    "practice/sessions.json",
    "practice/awards.json",
    "practice/settings.json",
    "practice/music.json",
    "practice/sounds.json"
  ];
  const pending = entries.filter((e) => !e.directory && e.name !== manifest);
  let index = 0;
  function verify(): Step {
    try {
      const end = Math.min(pending.length, index + 32);
      while (index < end) {
        const entry = pending[index++];
        const name = entry.name;
        if (!chosen.some((key) => name.startsWith(key + "/"))) return "failed";
        if (json.includes(name)) continue; // Already checked by its app's reader.
        if (name.startsWith("diary/photos/")) {
          const hash = name.slice(name.lastIndexOf("/") + 1).split(".")[0];
          if (!archive.checkEntry(name, entry.size, hash)) return "failed";
          break;
        }
        if (tracks.has(name)) {
          archive.extract(name, scratch.root(), "check.bin", { sync: false });
          scratch.remove("check.bin");
          break;
        }
        if (
          name !== "practice/sessions.csv" &&
          !(name.startsWith("diary/") && name.endsWith(".md")) &&
          !(name.startsWith("diary/drawings/") && name.endsWith(".svg"))
        )
          return "failed";
        archive.readText(name, 32 * 1024 * 1024);
        if (entry.size >= 262144) break;
      }
      return index === pending.length ? "done" : "working";
    } catch {
      return "failed";
    }
  }
  return { data, habitsReader, verify, progress: () => String(index) + " / " + pending.length };
}

export function merge(
  access: Access,
  choice: Choice,
  archive: Archive,
  data: OlderBackup
) {
  const { diary, habits, practice, lists } = data;
  const parts: (() => Part)[] = [];
  let added = 0;
  let missing = choice.diary ? data.missing : 0;
  // Practice stores achievements for all apps. Restore them first so a restart
  // between batches cannot recreate Diary or Habits awards with new timestamps.
  if (choice.practice && practice)
    parts.push(() => {
      const job = access.practice.add(practice, {
        restore: choice.restore,
        music: choice.music ? { archive, folder: "practice/" } : undefined
      });
      return {
        step: job.step,
        stop: job.stop,
        finish: () => {
          added += job.added.sessions + job.added.tracks + job.added.workouts;
          missing += job.added.skipped;
        }
      };
    });
  if (choice.diary && diary)
    parts.push(() => {
      const job = access.diary.add(diary, {
        restore: choice.restore,
        photos: choice.photos ? { archive, folder: "diary/" } : undefined
      });
      return {
        pictures: job.progress,
        step: job.step,
        stop: job.stop,
        finish: () => {
          added += job.added.days + job.added.photos;
          missing += job.added.skipped;
        }
      };
    });
  if (choice.habits && habits)
    parts.push(() => {
      const job = access.habits.add(habits, choice.restore);
      return {
        step: () => runHabitsStep(job.step),
        fraction: job.progress,
        stop: job.stop,
        finish: () => {
          added += job.added.habits + job.added.days;
        }
      };
    });
  if (choice.lists && lists)
    parts.push(() => {
      const count = access.lists.importLists(lists, access.key, choice.restore);
      return {
        step: () => {
          if (count === undefined) return "failed";
          const result = access.lists.listWriteResult(access.key, "done");
          return result === "" ? "working" : result === "done" ? "done" : "failed";
        },
        finish: () => {
          added += count ?? 0;
        }
      };
    });
  const routines = data.routines;
  if (choice.routines && routines)
    parts.push(() => {
      const job = access.routines?.restore(routines.text);
      return {
        step: () => {
          const status = job?.step();
          return status === "working" ? "working" : status === "done" ? "done" : "failed";
        },
        finish: () => {
          added += job?.added ?? 0;
        }
      };
    });
  const job = sequence(
    access,
    parts,
    () => {},
    () => {}
  );
  return { ...job, added: () => added, missing: () => missing };
}

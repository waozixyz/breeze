import { parseJson } from "ziran";
import { isObject } from "ziran/json/json";
import type { Workspace } from "ziran/files/workspace";
import { create, type Archive } from "ziran/zip/zip";
import type { DiaryBackupAccess } from "waozi/diary/backup";
import { habitsInBackup, type HabitsBackupAccess } from "waozi/habits/backup";
import type { PracticeBackupAccess } from "waozi/practice/backup";
import { countLists, readListsBackup, writeListsBackup } from "waozi/lists/backup";
import type { ListsSession } from "waozi/lists/session";
import { olderBackup, type OlderBackup } from "./older";
import version from "../version.txt";

export const limits = { maxBytes: 2147483647, maxEntries: 65535 };
export const filename = "breeze.zip";
const manifest = "manifest.json";
const listsFile = "lists/lists.json";
const apps = ["diary", "practice", "habits", "lists"];
export interface Access {
  key: string;
  current: () => boolean;
  diary: DiaryBackupAccess;
  practice: PracticeBackupAccess;
  habits: HabitsBackupAccess;
  lists: ListsSession;
}
export interface Choice {
  diary: boolean;
  practice: boolean;
  habits: boolean;
  lists: boolean;
  photos: boolean;
  music: boolean;
  restore: boolean;
}
export function counts(access: Access) {
  const diary = access.diary.count();
  const practice = access.practice.count();
  return {
    diary: diary.days,
    photos: diary.photos,
    photoBytes: diary.photoBytes,
    practice: practice.sessions,
    tracks: practice.tracks,
    trackBytes: practice.trackBytes,
    habits: access.habits.count().habits,
    lists: countLists(access.lists.lists.value).lists,
    deleted: 0
  };
}
export function contents(access: Access, data: OlderBackup) {
  const { diary, habits, practice, lists } = data;
  const d = diary && access.diary.plan(diary, false);
  const h = habits && access.habits.plan(habits, false);
  const p = practice && access.practice.plan(practice);
  if ((diary && !d) || (habits && !h) || (practice && !p)) return undefined;
  return {
    diary: diary?.days.length ?? -1,
    photos: diary?.photos.length ?? 0,
    photoBytes: diary?.photos.reduce((sum, photo) => sum + photo.size, 0) ?? 0,
    practice:
      practice?.rows.filter((row) => row.collection === "private.inbe.v1.sessions")
        .length ?? -1,
    tracks: practice?.music.length ?? 0,
    trackBytes: practice?.music.reduce((sum, track) => sum + track.size, 0) ?? 0,
    habits: habits ? habitsInBackup(habits).habits : -1,
    lists: lists ? countLists(lists).lists : -1,
    deleted: (d?.deleted ?? 0) + (p?.deleted ?? 0) + (h?.deleted ?? 0)
  };
}

type Step = "working" | "failed" | "done";
interface Part {
  step: () => Step;
  stop?: () => void;
  finish?: () => void;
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
  return { step, stop, progress: () => String(total - parts.length) + " / " + total };
}

export function pack(access: Access, choice: Choice, root: string) {
  const zip = create(root, filename, limits);
  const parts: (() => Part)[] = [];
  const saved: Record<string, number> = {};
  let missing = 0;
  let pictures: { photos: number; done: number } | undefined;
  if (choice.diary)
    parts.push(() => {
      saved.diary = access.diary.count().days;
      const job = access.diary.write(zip, "diary/", choice.photos);
      pictures = job.progress;
      return {
        step: job.step,
        stop: job.stop,
        finish: () => {
          missing = job.progress.missing;
          pictures = undefined;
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
        const lists = access.lists.lists.value;
        saved.lists = countLists(lists).lists;
        zip.writestr(listsFile, writeListsBackup(lists));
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
    progress: () =>
      pictures && pictures.photos > 0
        ? String(pictures.done) + " / " + pictures.photos
        : job.progress()
  };
}

// open() has checked the central directory, sizes, path components and duplicate
// names. Verify even optional files before offering the first durable write.
export function inspect(access: Access, archive: Archive, scratch: Workspace) {
  if (!archive.ready()) return undefined;
  const entries = archive.entries();
  if (!entries.some((e) => e.name === manifest)) return olderBackup(archive);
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
    if (key === "habits") data.habits = access.habits.read(archive, "habits/");
    if (key === "lists")
      data.lists = readListsBackup(archive.readText(listsFile, 32 * 1024 * 1024));
    if (
      (key === "diary" && !data.diary) ||
      (key === "practice" && !data.practice) ||
      (key === "habits" && !data.habits) ||
      (key === "lists" && !data.lists)
    )
      return undefined;
  }
  for (const entry of entries) {
    const name = entry.name;
    if (name === manifest || entry.directory) continue;
    if (!chosen.some((key) => name.startsWith(key + "/"))) return undefined;
    if (name.startsWith("diary/photos/")) {
      const hash = name.slice(name.lastIndexOf("/") + 1).split(".")[0];
      if (!archive.checkEntry(name, entry.size, hash)) return undefined;
    } else if (name.startsWith("practice/music/")) {
      archive.extract(name, scratch.root(), "check.bin", { sync: false });
      scratch.remove("check.bin");
    } else if (!name.endsWith(".json")) {
      archive.readText(name, 32 * 1024 * 1024);
    }
  }
  return data;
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
  if (choice.diary && diary)
    parts.push(() => {
      const job = access.diary.add(diary, {
        restore: choice.restore,
        photos: choice.photos ? { archive, folder: "diary/" } : undefined
      });
      return {
        step: job.step,
        stop: job.stop,
        finish: () => {
          added += job.added.days + job.added.photos;
          missing += job.added.skipped;
        }
      };
    });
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
  if (choice.habits && habits)
    parts.push(() => {
      const job = access.habits.add(habits, choice.restore);
      return {
        step: job.step,
        stop: job.stop,
        finish: () => {
          added += job.added.habits + job.added.days;
        }
      };
    });
  if (choice.lists && lists)
    parts.push(() => {
      const count = access.lists.importLists(lists, access.key);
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
  const job = sequence(
    access,
    parts,
    () => {},
    () => {}
  );
  return { ...job, added: () => added, missing: () => missing };
}

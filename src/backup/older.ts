import { olderDiaryBackup } from "waozi/diary/backup";
import { olderHabitsBackup } from "waozi/habits/backup";
import type { TaskList } from "waozi/lists/model";
import type { PracticeBackupAccess } from "waozi/practice/backup";
import { workspace } from "ziran/files/workspace";
import { openReadOnly, type Database } from "ziran/sqlite/sqlite";
import type { Archive } from "ziran/zip/zip";
import { readLegacyRecords, type LegacyPractice } from "../migration/records";

export interface OlderBackup {
  diary?: ReturnType<typeof olderDiaryBackup>["backup"];
  habits?: NonNullable<ReturnType<typeof olderHabitsBackup>>;
  practice?: NonNullable<ReturnType<PracticeBackupAccess["read"]>>;
  lists?: TaskList[];
  missing: number;
}

// Mirror legacyPracticeSetting without consulting the signed-in profile. Only
// these preferences belong to Practice. Never forward the snapshot's identity.
const practiceKeys: Record<string, string> = {
  play_in_background: "play_in_background",
  picture_in_picture: "picture_in_picture",
  whm_rounds: "max_rounds",
  whm_breaths: "max_breaths",
  whm_speed: "speed",
  whm_pause: "pause_seconds",
  whm_progressive: "progressive_speed",
  whm_start_speed: "progressive_start_speed",
  whm_in_out: "breath_animation",
  whm_double_tap: "double_tap_to_breathe",
  patterns_preset: "patterns_preset",
  patterns_custom_0: "patterns_custom_in",
  patterns_custom_1: "patterns_custom_hold_in",
  patterns_custom_2: "patterns_custom_exhale",
  patterns_custom_3: "patterns_custom_hold_out",
  patterns_minutes: "patterns_duration_minutes",
  meditation_overtime: "meditation_overtime_enabled",
  meditation_extend: "meditation_show_extend_controls",
  meditation_bell: "meditation_interval_bell",
  sun_rounds: "sun_salutation_repetitions",
  sun_start: "sun_salutation_start_seconds",
  sun_end: "sun_salutation_end_seconds",
  taichi_view: "tai_chi_view",
  taichi_item: "tai_chi_item",
  taichi_progress: "tai_chi_progress",
  astral_practice: "astral_projection_exercise",
  exercise_type: "exercise_type",
  workout_routine: "workout_routine",
  sound_volume: "sound_volume",
  music_volume: "music_volume",
  practice_music_mask: "practice_music_mask",
  practice_music_track_wim_hof: "practice_music_track_wim_hof",
  practice_music_track_meditation: "practice_music_track_meditation",
  practice_music_track_sun_salutation: "practice_music_track_sun_salutation",
  practice_music_track_tai_chi: "practice_music_track_tai_chi",
  practice_music_track_3: "practice_music_track_3",
  practice_music_track_5: "practice_music_track_5",
  practice_music_track_6: "practice_music_track_6",
  voice_narration_enabled: "voice_narration_enabled"
};
const meditationPresets: Record<string, string> = {
  "0": "5",
  "1": "15",
  "2": "30",
  "3": "60",
  "4": "120"
};

function practiceBackup(source: LegacyPractice): OlderBackup["practice"] {
  if (source.partial || source.partialAwards || source.partialAlerts)
    return undefined;
  const old = source.settings;
  const settings: Record<string, string> = {};
  for (const key of Object.keys(practiceKeys)) {
    const value = old[practiceKeys[key]];
    if (value !== undefined) settings[key] = value;
  }
  const half = old.retention_marker_enabled;
  const minute = old.minute_bell_enabled;
  if (half === "1" || minute === "1" || half === "0" || minute === "0") {
    settings.whm_reminder = half === "1" ? "30" : minute === "1" ? "60" : "0";
  }
  const mode = old.meditation_duration_mode;
  const minutes =
    mode === "5" ? old.meditation_custom_minutes : meditationPresets[mode];
  if (typeof minutes === "string") settings.meditation_minutes = minutes;
  for (const sun of [true, false]) {
    const prefix = sun ? "sun_salutation_" : "tai_chi_";
    const value = old[prefix + "character"];
    let character: string | undefined;
    if (sun && old.sun_salutation_flat_characters === "1") character = value;
    else if (value === "0" || value === "1") character = sun ? "0" : value;
    else if (value === "2" || value === "3")
      character = sun ? "1" : value === "2" ? "0" : "1";
    if (character !== undefined)
      settings[sun ? "sun_character" : "taichi_character"] = character;
    const voice = old[prefix + "voice"];
    const chosen = voice === "0" || voice === "1" ? voice : character;
    if (chosen !== undefined)
      settings[sun ? "voice_sunsalutation" : "voice_taichi"] =
        chosen === "1" ? "male" : "";
  }
  const rows = [...source.rows, ...source.awards];
  if (source.alerts !== undefined) rows.push(source.alerts);
  return { rows, settings, home: [], workouts: [], music: [] };
}

function listsBackup(db: Database, user: string): TaskList[] | undefined {
  try {
    const lists = new Map<string, TaskList>();
    for (const row of db.query(
      "SELECT id,title FROM elist_lists WHERE user_id=? AND deleted_at=0 ORDER BY sort_order,id",
      [user]
    )) {
      if (
        typeof row.id !== "string" ||
        !row.id ||
        lists.has(row.id) ||
        typeof row.title !== "string"
      )
        return undefined;
      lists.set(row.id, { id: row.id, name: row.title, tasks: [] });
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
        typeof row.comment !== "string" ||
        (row.done !== 0 && row.done !== 1)
      )
        return undefined;
      lists
        .get(row.list_id)
        ?.tasks.push({
          id: row.id,
          title: row.title,
          note: row.comment,
          done: row.done === 1
        });
    }
    return [...lists.values()];
  } catch {
    // Earlier databases may not have Lists. Keep the other apps available.
    return undefined;
  }
}

function readDatabase(db: Database): OlderBackup | undefined {
  const records = readLegacyRecords(db);
  if (!records) return undefined;
  const { practice, diary } = records;
  const result: OlderBackup = {
    practice: practiceBackup(practice),
    lists: listsBackup(db, practice.user),
    habits: olderHabitsBackup(db, practice.user),
    missing: 0
  };
  if (!diary.partial) {
    const converted = olderDiaryBackup([...diary.rows, ...diary.entityRows]);
    result.diary = converted.backup;
    result.missing = converted.missing;
  }
  return result.diary || result.practice || result.habits || result.lists
    ? result
    : undefined;
}

export function olderBackup(archive: Archive): OlderBackup | undefined {
  try {
    const matches = archive
      .entries()
      .filter(
        (entry) =>
          !entry.directory &&
          (entry.name === "inbe-data/inbe.db" ||
            entry.name === "breathing-data/breathing.db")
      );
    if (matches.length !== 1) return undefined;
    const files = workspace("breeze-older");
    try {
      archive.extract(matches[0].name, files.root(), "snapshot.db", {
        sync: false
      });
      const db = openReadOnly(files.root(), "snapshot.db");
      try {
        return db.ready() ? readDatabase(db) : undefined;
      } finally {
        db.close();
      }
    } finally {
      files.close();
    }
  } catch {
    return undefined;
  }
}

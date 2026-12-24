import { registeredAward } from "waozi/entity/profile";
import { parseJson } from "ziran";
import { isHex } from "ziran/bytes/hex";
import { isObject } from "ziran/json/json";
import { validId } from "waozi/entity/inbe-cursor";
import type { AccountKeys } from "ziran/mesh/keys";
import { nodeOrigin } from "ziran/mesh/origin";
import type { Database, SqlRow, SqlValue } from "ziran/sqlite/sqlite";
import type { RemoteWrite } from "ziran/sync/inbox";
import { byteLength } from "ziran/text/utf8";
import { calendarDate, dayOrdinal } from "ziran/time/calendar";
import { formatUtc } from "ziran/time/utc";

const collection = "private.inbe.v1.sessions";
const lastSecond = 253402300799;
// Leave room for the installed contract's JSON envelope and Android's UTF-16
// Binder overhead, including quotes and backslashes in archived notes.
export const legacyBatchBytes = 240 * 1024;

export function legacyRowBytes(row: RemoteWrite): number {
  const encoded = JSON.stringify(JSON.stringify(row));
  // There are at most 16 rows per batch. If even the largest UTF-8
  // representation fits its share, skip the per-character scan.
  const bound = encoded.length * 3 + 1;
  return bound <= legacyBatchBytes / 16 ? bound : byteLength(encoded) + 1;
}

const settingNames = [
  "language",
  "language_setup_done",
  "tutorial_seen",
  "tutorial_step",
  "launcher_guide_seen",
  "launcher_grid_view",
  "launcher_favorite_count",
  "launcher_favorite_0",
  "launcher_favorite_1",
  "launcher_favorite_2",
  "launcher_favorite_3",
  "launcher_favorite_4",
  "launcher_favorite_5",
  "launcher_favorite_6",
  "launcher_favorite_7",
  "launcher_favorite_8",
  "launcher_favorite_9",
  "launcher_favorite_10",
  "launcher_favorite_11",
  "launcher_favorite_12",
  "bottom_nav_route_count",
  "bottom_nav_route_0",
  "bottom_nav_route_1",
  "bottom_nav_route_2",
  "bottom_nav_route_3",
  "bottom_nav_route_4",
  "bottom_nav_route_5",
  "bottom_nav_route_6",
  "exercise_manual_seen_mask",
  "lumi_guides_seen",
  "speed",
  "max_rounds",
  "max_breaths",
  "pause_seconds",
  "progressive_speed",
  "progressive_start_speed",
  "breath_animation",
  "double_tap_to_breathe",
  "advanced_session_controls",
  "hold_display_mode",
  "retention_marker_enabled",
  "minute_bell_enabled",
  "sound_volume",
  "music_volume",
  "audio_cue_breath_in",
  "audio_cue_breath_out",
  "audio_cue_bell",
  "voice_narration_enabled",
  "guide_narration_enabled",
  "guide_narration_muted",
  "play_in_background",
  "picture_in_picture",
  "exercise_type",
  "workout_routine",
  "practice_order",
  "practice_category_tab",
  "practice_music_mask",
  "practice_music_track_wim_hof",
  "practice_music_track_meditation",
  "practice_music_track_sun_salutation",
  "practice_music_track_tai_chi",
  "practice_music_track_3",
  "practice_music_track_5",
  "practice_music_track_6",
  "sun_salutation_character",
  "sun_salutation_flat_characters",
  "sun_salutation_repetitions",
  "sun_salutation_start_seconds",
  "sun_salutation_end_seconds",
  "sun_salutation_voice",
  "sun_salutation_narration_language",
  "tai_chi_character",
  "tai_chi_view",
  "tai_chi_voice",
  "tai_chi_item",
  "tai_chi_progress",
  "tai_chi_habit_made",
  "tai_chi_narration_language",
  "astral_projection_exercise",
  "astral_projection_narration_language",
  "patterns_preset",
  "patterns_custom_in",
  "patterns_custom_hold_in",
  "patterns_custom_exhale",
  "patterns_custom_hold_out",
  "patterns_duration_minutes",
  "meditation_duration_mode",
  "meditation_custom_minutes",
  "meditation_show_extend_controls",
  "meditation_overtime_enabled",
  "meditation_interval_bell",
  "meditation_music_track",
  "theme",
  "theme_source",
  "theme_mode",
  "glow_effects",
  "style_lightfield_glow",
  "dark_mode",
  "orientation_mode",
  "ui_scale",
  "main_tab",
  "fullscreen",
  "on_screen_keyboard",
  "notification_habit_reminders",
  "notification_achievements",
  "breaks_enabled",
  "break_block_mode",
  "break_sounds_enabled",
  "break_reading_mode",
  "break_micro_counts_as_activity",
  "break_daily_state_day",
  "break_daily_state_active",
  "break_daily_state_skipped"
];
for (const timer of ["micro", "rest", "daily"]) {
  for (const field of [
    "enabled",
    "limit",
    "duration",
    "postpone",
    "max_prompts",
    "show_skip",
    "show_postpone"
  ]) {
    settingNames.push("break_" + timer + "_" + field);
  }
}

export function isLegacyPreference(key: string): boolean {
  return contains(settingNames, key);
}

export interface LegacyOrigin {
  user: string;
  owner: string;
  node: string;
  syncEnabled: boolean;
}

export interface LegacyPractice extends LegacyOrigin {
  rows: RemoteWrite[];
  awards: RemoteWrite[];
  partialAwards: boolean;
  alerts?: RemoteWrite;
  partialAlerts: boolean;
  settings: Record<string, string>;
  partial: boolean;
}

export interface LegacyRecords {
  practice: LegacyPractice;
  diary: {
    rows: RemoteWrite[];
    entityRows: RemoteWrite[];
    photos: LegacyPhoto[];
    partial: boolean;
  };
  keys: AccountKeys | undefined;
  nodes: string[];
}

export interface LegacyPhoto {
  kind: "diary" | "media";
  name: string;
  hash: string;
  size: number;
  updatedAt: number;
  remote: boolean;
}

function integer(value: unknown, low: number, high: number): value is number {
  return (
    typeof value === "number" &&
    Math.floor(value) === value &&
    value >= low &&
    value <= high
  );
}

function text(value: SqlValue | undefined): string {
  return typeof value === "string" ? value : "";
}

export function contains(values: string[], value: string): boolean {
  for (let index = 0; index < values.length; index++) {
    if (values[index] === value) {
      return true;
    }
  }
  return false;
}

function optional(columns: string[], key: string, defaultSql: string): string {
  return contains(columns, key) ? "s." + key : defaultSql + " AS " + key;
}

function columns(db: Database, table: string): string[] {
  return db
    .query("PRAGMA table_info(" + table + ")", [])
    .map((column) => text(column.name));
}

function preferenceNodes(settings: Record<string, string>): string[] {
  const nodes: string[] = [];
  const active = nodeOrigin(settings["$sync_server_url"] ?? "");
  if (active !== "") {
    nodes.push(active);
  }
  const count = Number(settings["$sync_node_count"] ?? "0");
  if (count >= 1 && count <= 8 && Math.floor(count) === count) {
    for (let index = 0; index < count && nodes.length < 8; index++) {
      const node = nodeOrigin(settings["$sync_node_" + index] ?? "");
      if (node !== "" && !contains(nodes, node)) {
        nodes.push(node);
      }
    }
  }
  // A failed connection could move the active node without changing the
  // account's preferred node. Keep the preference when it is still configured.
  const preferred = nodeOrigin(settings["$sync_preferred_node"] ?? "");
  if (preferred !== "" && preferred !== active && contains(nodes, preferred)) {
    const ordered = [preferred];
    for (let index = 0; index < nodes.length; index++) {
      if (nodes[index] !== preferred) {
        ordered.push(nodes[index]);
      }
    }
    return ordered;
  }
  return nodes;
}

function readAccountKeys(
  db: Database,
  user: string,
  owner: string
): AccountKeys | undefined {
  if (owner === "") {
    return undefined;
  }
  const rows = db.query(
    "SELECT key,value FROM settings WHERE user_id=? AND length(value)<=8192 " +
      "AND key IN ('sync_public_key','sync_private_key') AND EXISTS (" +
      "SELECT 1 FROM settings WHERE user_id=? AND key='sync_public_id' AND value=?)",
    [user, user, owner]
  );
  let publicKey = "";
  let privateKey = "";
  for (let index = 0; index < rows.length; index++) {
    const row = rows[index];
    if (row.key === "sync_public_key") {
      publicKey = text(row.value);
    } else if (row.key === "sync_private_key") {
      privateKey = text(row.value);
    }
  }
  return publicKey === "" || privateKey === ""
    ? undefined
    : { accountId: owner, publicKey, privateKey };
}

function sessionRecord(row: SqlRow, rounds: SqlRow[]): RemoteWrite | undefined {
  const id = row.id;
  if (
    typeof id !== "string" ||
    !validId(id) ||
    !integer(row.started_at, 1, lastSecond) ||
    !integer(row.updated_at, 0, lastSecond) ||
    !integer(row.deleted_at, 0, lastSecond)
  ) {
    return undefined;
  }
  const updated = Math.max(row.updated_at || row.started_at, row.deleted_at);
  if (row.deleted_at > 0) {
    return {
      collection,
      id,
      updated_at: updated * 1000,
      deleted_at: row.deleted_at,
      document: ""
    };
  }
  if (
    !integer(row.local_date, 10101, 99991231) ||
    calendarDate(dayOrdinal(row.local_date)) !== row.local_date ||
    !integer(row.activity, 0, 2147483647) ||
    rounds.length > 12 ||
    !integer(row.rounds_hash, 0, 4294967295) ||
    !integer(row.topic, -2147483648, 2147483647) ||
    !integer(row.mood_before, 0, 5) ||
    !integer(row.mood_after, 0, 5) ||
    !integer(row.energy, 0, 5) ||
    !integer(row.stress, 0, 5) ||
    typeof row.source !== "string" ||
    typeof row.note !== "string" ||
    typeof row.tags !== "string"
  ) {
    return undefined;
  }
  const recorded: {
    round_index: number;
    breaths: number;
    hold_seconds: number;
  }[] = [];
  let previousIndex = -1;
  for (let index = 0; index < rounds.length; index++) {
    const round = rounds[index];
    if (
      !integer(round.round_index, 0, 2147483647) ||
      round.round_index <= previousIndex ||
      !integer(round.seconds, 1, 2147483647)
    ) {
      return undefined;
    }
    previousIndex = round.round_index;
    recorded.push({
      round_index: round.round_index,
      breaths: 0,
      hold_seconds: round.seconds
    });
  }

  const details = parseJson(text(row.details));
  if (!details.ok || !isObject(details.value)) {
    return undefined;
  }
  const meditation = row.meditation_seconds;
  if (row.activity === 1 && recorded.length === 0 && integer(meditation, 1, 864000)) {
    // Older rows can carry duration solely in meditation_logs.
    if (details.value.version !== 1) {
      details.value.version = 1;
      details.value.repetitions = 0;
      details.value.start_seconds = 0;
      details.value.end_seconds = 0;
      details.value.cycles = 0;
      details.value.item = "";
      details.value.title = "";
      details.value.duration_seconds = meditation;
    } else if (details.value.duration_seconds === 0) {
      details.value.duration_seconds = meditation;
    }
  }
  if (
    details.value.version === 1 &&
    (!integer(details.value.duration_seconds, 0, 864000) ||
      !integer(details.value.repetitions, 0, 1000) ||
      !integer(details.value.start_seconds, 0, 3600) ||
      !integer(details.value.end_seconds, 0, 3600) ||
      !integer(details.value.cycles, 0, 1000000) ||
      typeof details.value.item !== "string" ||
      byteLength(details.value.item) >= 96 ||
      typeof details.value.title !== "string" ||
      byteLength(details.value.title) >= 160)
  ) {
    return undefined;
  }
  // Use the released private.inbe.v1.sessions field order and original IDs.
  const document = JSON.stringify({
    id,
    started_at: formatUtc(row.started_at * 1000),
    local_date: row.local_date,
    topic: String(row.topic),
    activity: row.activity,
    source: row.source,
    rounds_hash: String(row.rounds_hash),
    mood_before: row.mood_before,
    mood_after: row.mood_after,
    energy: row.energy,
    stress: row.stress,
    note: row.note,
    tags: row.tags,
    details: details.value,
    deleted_at: 0,
    updated_at: formatUtc(updated * 1000),
    rounds: recorded
  });
  const record = {
    collection,
    id,
    updated_at: updated * 1000,
    deleted_at: 0,
    document
  };
  return legacyRowBytes(record) <= legacyBatchBytes ? record : undefined;
}

// Released settings share a global award namespace across bundled apps.
const practiceAwardGroup = [
  "practices",
  "whm",
  "meditation",
  "patterns",
  "sunsalutation",
  "taichi"
];
const awardPrefix = "cell.achievement.award.";
const alertsKey = "notification_achievements";

function readPracticeAwards(
  db: Database,
  user: string,
  stampColumn: string
): {
  rows: RemoteWrite[];
  partial: boolean;
  alerts?: RemoteWrite;
  partialAlerts: boolean;
} {
  const source = db.query(
    "SELECT key,value," +
      stampColumn +
      " FROM settings WHERE user_id=? AND (key GLOB 'cell.achievement.award.*' OR key=?) ORDER BY key",
    [user, alertsKey]
  );
  const rows: RemoteWrite[] = [];
  let partial = false;
  let alerts: RemoteWrite | undefined;
  let partialAlerts = false;
  for (let index = 0; index < source.length; index++) {
    const row = source[index];
    const key = text(row.key);
    const value = text(row.value);
    const stamp = row.updated_at;
    if (key === alertsKey) {
      if ((value === "0" || value === "1") && integer(stamp, 1, lastSecond)) {
        alerts = {
          collection: "private.inbe.v1.achievements",
          id: key,
          updated_at: stamp * 1000,
          deleted_at: 0,
          document: JSON.stringify({
            key,
            value,
            updated_at: formatUtc(stamp * 1000)
          })
        };
      } else {
        partialAlerts = true;
      }
      continue;
    }
    if (
      !registeredAward(key.slice(awardPrefix.length)) &&
      !contains(practiceAwardGroup, key.slice(awardPrefix.length).split(".")[0])
    ) {
      continue;
    }
    const parsed = value.length <= 2048 ? parseJson(value) : undefined;
    const award = parsed !== undefined && parsed.ok ? parsed.value : undefined;
    if (
      !validId(key) ||
      !integer(stamp, 1, lastSecond) ||
      !isObject(award) ||
      award.version !== 1 ||
      award.rule !== 1 ||
      !integer(award.earned, 0, lastSecond) ||
      (award.day !== 0 &&
        (!integer(award.day, 10101, 99991231) ||
          calendarDate(dayOrdinal(award.day)) !== award.day))
    ) {
      partial = true;
      continue;
    }
    rows.push({
      collection: "private.inbe.v1.achievements",
      id: key,
      updated_at: stamp * 1000,
      deleted_at: 0,
      document: JSON.stringify({
        key,
        value,
        updated_at: formatUtc(stamp * 1000)
      })
    });
  }
  return { rows, partial, alerts, partialAlerts };
}

function readDiaryRecords(
  db: Database,
  user: string,
  stampColumn: string
): LegacyRecords["diary"] {
  const rows: RemoteWrite[] = [];
  const entityRows: RemoteWrite[] = [];
  const photos: LegacyPhoto[] = [];
  let partial = false;
  // The cell payload is the released wire format. Keep the setting value as
  // text so day manifests, Markdown chunks and media metadata keep their bytes.
  const cells = db.query(
    "SELECT key,value," +
      stampColumn +
      " FROM settings WHERE user_id=? AND " +
      "(key GLOB 'cell.diary.chunk.*' OR key GLOB 'cell.diary.file.*' OR " +
      "(key GLOB 'cell.media.*' AND length(key)=75) OR " +
      "(key GLOB 'entity.photos.*' AND length(key)=78)) ORDER BY key",
    [user]
  );
  for (let index = 0; index < cells.length; index++) {
    const { key, value, updated_at } = cells[index];
    if (
      typeof key !== "string" ||
      !validId(key) ||
      typeof value !== "string" ||
      (value.length * 3 >= 65536 && byteLength(value) >= 65536) ||
      !integer(updated_at, 1, lastSecond)
    ) {
      partial = true;
      continue;
    }
    const media = key.startsWith("cell.media.");
    const entity = key.startsWith("entity.photos.");
    const hashId = entity ? key.slice(14) : media ? key.slice(11) : "";
    if ((entity || media) && !isHex(hashId, 64)) {
      partial = true;
      continue;
    }
    const row = {
      collection: entity
        ? "private.entity.v1.photos"
        : media
          ? "private.inbe.v1.media"
          : "private.inbe.v1.cells",
      id: entity ? hashId : key,
      updated_at: updated_at * 1000,
      deleted_at: value === "" ? updated_at : 0,
      document:
        entity || value === ""
          ? value
          : JSON.stringify({
              key,
              value,
              updated_at: formatUtc(updated_at * 1000)
            })
    };
    if (legacyRowBytes(row) > legacyBatchBytes) {
      partial = true;
    } else if (entity) {
      entityRows.push(row);
    } else {
      rows.push(row);
    }
    const file = key.startsWith("cell.diary.file.") ? key.slice(16) : "";
    if (
      value === "" ||
      (!entity && !media && (file === "" || file.endsWith(".json")))
    ) {
      continue;
    }
    const parsed = parseJson(value);
    if (!parsed.ok || !isObject(parsed.value)) {
      partial = true;
      continue;
    }
    const { hash, size, count, photo, blob, blobs } = parsed.value;
    if (
      typeof hash !== "string" ||
      !isHex(hash, 64) ||
      !integer(size, 1, 16 * 1024 * 1024) ||
      ((media || entity) && hashId !== hash)
    ) {
      partial = true;
      continue;
    }
    if (count === Math.ceil(size / 1024)) {
      continue;
    }
    photos.push({
      kind: media || entity ? "media" : "diary",
      name: media || entity ? hash : file,
      hash,
      size,
      updatedAt: updated_at * 1000,
      remote:
        photo === hash ||
        (typeof blob === "string" &&
          isHex(blob, 64) &&
          typeof parsed.value.key === "string" &&
          isHex(parsed.value.key, 64)) ||
        (entity && Array.isArray(blobs) && blobs.length > 0)
    });
  }
  return { rows, entityRows, photos, partial };
}

// Also used by the supplemental migration. Do not read keys or load the
// session and diary histories again when only the missing preferences are needed.
export function readLegacyIdentity(db: Database) {
  db.exec("PRAGMA trusted_schema=OFF");
  const checked = db.query("PRAGMA quick_check(1)", []);
  if (checked.length !== 1 || checked[0].quick_check !== "ok") {
    return undefined;
  }
  // Inner Breeze used the oldest local user as the active SQLite identity.
  // Its owner marker does not authorize claiming any other user's rows.
  const users = db.query(
    "SELECT id,created_at FROM users WHERE kind='local' ORDER BY created_at,id LIMIT 2",
    []
  );
  const user = users.length === 0 ? "" : text(users[0].id);
  if (
    !validId(user) ||
    (users.length > 1 && users[0].created_at === users[1].created_at)
  ) {
    return undefined;
  }
  const ownership = db.query(
    "SELECT value FROM meta WHERE key='sync_data_owner_public_id'",
    []
  );
  const owner = ownership.length > 0 ? ownership[0].value : "";
  if (typeof owner !== "string" || (owner !== "" && !isHex(owner, 64))) {
    return undefined;
  }
  const names: SqlValue[] = [user];
  let slots = "";
  for (let index = 0; index < settingNames.length; index++) {
    names.push(settingNames[index]);
    slots += ",?";
  }
  const stored = db.query(
    "SELECT key,value FROM settings WHERE user_id=? AND length(value)<=8192 " +
      "AND (key IN ('sync_enabled','sync_server_url','sync_preferred_node','sync_node_count'" +
      slots +
      ") OR key GLOB 'sync_node_[0-7]')",
    names
  );
  const settings: Record<string, string> = {};
  const all: Record<string, string> = {};
  for (let index = 0; index < stored.length; index++) {
    const { key, value } = stored[index];
    if (typeof key === "string" && typeof value === "string" && value.length <= 8192) {
      all["$" + key] = value;
      if (isLegacyPreference(key)) {
        settings[key] = value;
      }
    }
  }
  const nodes = preferenceNodes(all);
  const node = owner === "" ? "" : (nodes[0] ?? "");
  const syncEnabled = all["$sync_enabled"] === "1";
  return { user, owner, node, syncEnabled, settings, nodes, multiple: users.length > 1 };
}

export function readLegacyRecords(db: Database): LegacyRecords | undefined {
  const identity = readLegacyIdentity(db);
  if (!identity) return undefined;
  const { user, owner, node, syncEnabled, settings, nodes } = identity;
  const keys =
    syncEnabled && node !== "" ? readAccountKeys(db, user, owner) : undefined;

  const sessionColumns = columns(db, "sessions");
  const meditationColumns = columns(db, "meditation_logs");
  const hasMeditationLogs = contains(meditationColumns, "duration_seconds");
  const meditation = hasMeditationLogs
    ? "(SELECT MAX(duration_seconds) FROM meditation_logs m WHERE m.user_id=s.user_id AND m.session_id=s.id)"
    : "NULL";
  const fields = [
    "s.id",
    "s.started_at",
    "s.local_date",
    "s.source",
    "s.rounds_hash",
    optional(sessionColumns, "topic", "0"),
    optional(sessionColumns, "activity", "0"),
    optional(sessionColumns, "mood_before", "0"),
    optional(sessionColumns, "mood_after", "0"),
    optional(sessionColumns, "energy", "0"),
    optional(sessionColumns, "stress", "0"),
    optional(sessionColumns, "note", "''"),
    optional(sessionColumns, "tags", "''"),
    optional(sessionColumns, "details", "'{}'"),
    optional(sessionColumns, "deleted_at", "0"),
    optional(sessionColumns, "updated_at", "0"),
    meditation + " AS meditation_seconds"
  ];
  let select = "SELECT " + fields[0];
  for (let index = 1; index < fields.length; index++) {
    select += "," + fields[index];
  }
  const sessions = db.query(
    select + " FROM sessions s WHERE s.user_id=? ORDER BY s.id",
    [user]
  );
  const sourceRounds = db.query(
    "SELECT r.session_id,r.round_index,r.seconds FROM session_rounds r JOIN sessions s ON s.id=r.session_id WHERE s.user_id=? ORDER BY r.session_id,r.round_index",
    [user]
  );
  const rows: RemoteWrite[] = [];
  let nextRound = 0;
  const incompleteText = db.query(
    "SELECT 1 AS incomplete FROM meta WHERE key='breeze_legacy_text_partial' AND value='1'",
    []
  );
  let partial =
    identity.multiple || (owner !== "" && node === "") || incompleteText.length > 0;
  for (let index = 0; index < sessions.length; index++) {
    const session = sessions[index];
    const rounds: SqlRow[] = [];
    while (
      nextRound < sourceRounds.length &&
      sourceRounds[nextRound].session_id === session.id
    ) {
      rounds.push(sourceRounds[nextRound++]);
    }
    const record = sessionRecord(session, rounds);
    if (record === undefined) {
      partial = true;
    } else {
      rows.push(record);
    }
  }
  // Released statistics also counted meditation logs with no session row.
  // Keep their completion day and duration, without reviving deleted sessions.
  if (hasMeditationLogs) {
    const updated = contains(meditationColumns, "updated_at")
      ? "m.updated_at"
      : "m.completed_at";
    const logs = db.query(
      "SELECT 'legacy-meditation-' || m.id AS id,m.completed_at AS started_at," +
        "CAST(strftime('%Y%m%d',m.completed_at,'unixepoch','localtime') AS INTEGER) AS local_date," +
        updated +
        " AS updated_at,0 AS deleted_at,1 AS activity,0 AS topic,0 AS rounds_hash," +
        "0 AS mood_before,0 AS mood_after,0 AS energy,0 AS stress,'' AS note,'' AS tags," +
        "'legacy-meditation-log' AS source,'{}' AS details,m.duration_seconds AS meditation_seconds " +
        "FROM meditation_logs m WHERE m.user_id=? AND m.duration_seconds>0 AND NOT EXISTS " +
        "(SELECT 1 FROM sessions s WHERE s.id=m.session_id) ORDER BY m.id",
      [user]
    );
    for (let index = 0; index < logs.length; index++) {
      const record = sessionRecord(logs[index], []);
      if (record === undefined) {
        partial = true;
      } else {
        rows.push(record);
      }
    }
  }
  // Text snapshots and early databases can have untimestamped preferences.
  // Such a snapshot is still valid even when it has no award or Diary rows.
  const stampColumn = contains(columns(db, "settings"), "updated_at")
    ? "updated_at"
    : "0 AS updated_at";
  const awards = readPracticeAwards(db, user, stampColumn);
  return {
    diary: readDiaryRecords(db, user, stampColumn),
    practice: {
      user,
      owner,
      node,
      syncEnabled,
      rows,
      awards: awards.rows,
      partialAwards: awards.partial,
      alerts: awards.alerts,
      partialAlerts: awards.partialAlerts,
      settings,
      partial
    },
    keys,
    nodes
  };
}

import { parseJson, service } from "ziran";
import { isObject } from "ziran/json/json";
import { openReadOnly, type Database } from "ziran/sqlite/sqlite";
import { dayOrdinal, calendarDate } from "ziran/time/calendar";
import { readLegacyIdentity, type LegacyOrigin } from "./records";

export interface LegacyBreak {
  localDate: string;
  breakType: number;
  taken: number;
  natural: number;
  skipped: number;
  postponed: number;
  updatedAt: number;
}
export interface Supplement extends LegacyOrigin {
  version: number;
  settings: Record<string, string>;
  breaks: LegacyBreak[];
}

const keys = ["reminder_count", "audio_custom_music_count", "audio_custom_sound_count"];
for (let i = 0; i < 16; i++) {
  for (const field of ["practice", "hour", "enabled", "last_day"]) {
    keys.push("reminder_" + i + "_" + field);
  }
  for (const field of ["path", "title"]) {
    keys.push("audio_custom_music_" + i + "_" + field);
    if (i < 8) keys.push("audio_custom_sound_" + i + "_" + field);
  }
}

function matches(value: LegacyOrigin, scope: LegacyOrigin) {
  return value.user === scope.user && value.owner === scope.owner &&
    value.node === scope.node && value.syncEnabled === scope.syncEnabled;
}
function whole(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}
function dateText(date: number): string {
  const s = String(date);
  return s.slice(0, 4) + "-" + s.slice(4, 6) + "-" + s.slice(6);
}
function validDate(date: number) {
  return whole(date) && date >= 10000101 && date <= 99991231 && calendarDate(dayOrdinal(date)) === date;
}

export function decodeSupplement(text: string, scope: LegacyOrigin): Supplement | undefined {
  const value = parseJson(text).value;
  if (!isObject(value) || value.version !== 1 || !isObject(value.settings) ||
      !Array.isArray(value.breaks) || value.breaks.length > 21) return undefined;
  const saved = value as unknown as Supplement;
  if (!matches(saved, scope)) return undefined;
  for (const key of Object.keys(saved.settings)) {
    const item = saved.settings[key];
    if (!keys.includes(key) || typeof item !== "string" || item.length > 1024) return undefined;
  }
  const seen = new Set<string>();
  for (const row of saved.breaks) {
    if (!row || typeof row.localDate !== "string" || !whole(row.breakType) || row.breakType > 2 ||
        !whole(row.taken) || !whole(row.natural) || !whole(row.skipped) ||
        !whole(row.postponed) || !whole(row.updatedAt)) return undefined;
    const date = Number(row.localDate.split("-").join(""));
    const id = row.localDate + "/" + row.breakType;
    if (!validDate(date) || dateText(date) !== row.localDate || seen.has(id)) return undefined;
    seen.add(id);
  }
  return saved;
}

export function readSupplement(db: Database, scope: LegacyOrigin, today: number): Supplement | undefined {
  const source = readLegacyIdentity(db);
  if (!source || !matches(source, scope) || !validDate(today)) return undefined;
  const settings: Record<string, string> = {};
  for (const row of db.query(
    "SELECT key,value FROM settings WHERE user_id=? AND key IN (" + keys.map(() => "?").join(",") + ") AND length(value)<=1024",
    [scope.user, ...keys]
  )) {
    if (typeof row.key !== "string" || typeof row.value !== "string" || !keys.includes(row.key)) return undefined;
    // A receipt needs a file name only. Never treat a stored path as an authority to open it.
    settings[row.key] = row.key.endsWith("_path") ? row.value.split("/").pop() ?? "" : row.value;
  }
  const breaks: LegacyBreak[] = [];
  if (db.query("SELECT 1 FROM sqlite_master WHERE type='table' AND name='break_days'", []).length) {
    for (const row of db.query(
      "SELECT local_date,break_type,taken,natural,skipped,postponed,updated_at FROM break_days WHERE user_id=? AND local_date BETWEEN ? AND ? ORDER BY local_date,break_type LIMIT 22",
      [scope.user, calendarDate(dayOrdinal(today) - 6), today]
    )) {
      if (!whole(row.local_date) || !validDate(row.local_date) || !whole(row.break_type) ||
          !whole(row.taken) || !whole(row.natural) || !whole(row.skipped) || !whole(row.postponed) ||
          !whole(row.updated_at)) return undefined;
      breaks.push({ localDate: dateText(row.local_date), breakType: row.break_type,
        taken: row.taken, natural: row.natural, skipped: row.skipped,
        postponed: row.postponed, updatedAt: row.updated_at });
    }
  }
  return decodeSupplement(JSON.stringify({ version: 1, user: scope.user, owner: scope.owner,
    node: scope.node, syncEnabled: scope.syncEnabled, settings, breaks }), scope);
}

export function recoverSupplement(scope: LegacyOrigin, today: number) {
  const source = service("breeze-legacy");
  const root = source("snapshot");
  if (root === undefined || root === "missing") return "missing";
  if (!root.startsWith("/")) return undefined;
  try {
    const db = openReadOnly(root, "snapshot.db");
    try {
      return db.ready() ? readSupplement(db, scope, today) : undefined;
    } finally {
      db.close();
    }
  } catch {
    return undefined;
  } finally {
    source("release");
  }
}

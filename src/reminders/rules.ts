import { parseJson } from "ziran";
import { isObject } from "ziran/json/json";
import { dayOrdinal, calendarDate } from "ziran/time/calendar";
import { fromLocalMinute } from "ziran/time/time";

export const practices = ["whm", "meditation", "sunsalutation", "patterns"];
export const limit = 16;
export const prefix = "breeze-reminder-";
export interface Reminder {
  slot: number;
  practice: number;
  hour: number;
  enabled: boolean;
  lastDay: number;
}
function valid(n: number, end: number) {
  return Number.isInteger(n) && n >= 0 && n < end;
}
export function readReminders(text: string): Reminder[] | undefined {
  const record = parseJson(text).value;
  if (!isObject(record) || record.version !== 1 || !Array.isArray(record.rows)) return undefined;
  const rows = record.rows as Reminder[];
  if (rows.length > limit) return undefined;
  const ids = new Set<number>();
  for (const row of rows) {
    if (!row || !valid(row.slot, limit) || ids.has(row.slot) ||
        !valid(row.practice, practices.length) || !valid(row.hour, 24) ||
        !valid(row.lastDay, 10000000) || typeof row.enabled !== "boolean") return undefined;
    ids.add(row.slot);
  }
  return rows;
}
export function originalReminders(settings: Record<string, string>): Reminder[] {
  const count = Number(settings.reminder_count);
  const rows: Reminder[] = [];
  if (!valid(count, limit + 1)) return rows;
  for (let slot = 0; slot < count; slot++) {
    const key = "reminder_" + slot + "_";
    const practice = Number(settings[key + "practice"] ?? "0");
    const hour = Number(settings[key + "hour"] ?? "8");
    const last = Number(settings[key + "last_day"] ?? "0");
    if (!valid(practice, practices.length) || !valid(hour, 24)) continue;
    rows.push({ slot, practice, hour, enabled: settings[key + "enabled"] === "1",
      lastDay: valid(last, 10000000) ? last : 0 });
  }
  return rows;
}
export function addReminder(rows: Reminder[]): Reminder[] {
  for (let slot = 0; slot < limit; slot++) {
    if (!rows.some((row) => row.slot === slot)) {
      return [...rows, { slot, practice: 0, hour: 8, enabled: false, lastDay: 0 }];
    }
  }
  return rows;
}

// DailyAlarms handles local clock changes. A legacy reminder already delivered
// today must wait until the next local midnight, even on a 23- or 25-hour day.
export function availableAfter(lastDay: number, date: number): number {
  const year = Math.floor(date / 10000);
  const day = dayOrdinal(date);
  const key = year * 1000 + day - dayOrdinal(year * 10000 + 101) + 1;
  return lastDay === key ? fromLocalMinute(calendarDate(day + 1), 0) * 1000 : 0;
}

export function destination(open: unknown, rows: Reminder[]): string {
  if (open === "habits") return "habits";
  for (const row of rows) {
    const key = practices[row.practice];
    if (row.enabled && open === prefix + row.slot + "-" + key) return key;
  }
  return "";
}

// Desktop notifications live with the running app. Queue tomorrow as well so
// crossing midnight during sleep never skips the first alarm of the morning.
export function upcoming(rows: Reminder[], date: number, seconds: number) {
  const pending: { id: string; at: number; practice: string }[] = [];
  for (const row of rows) {
    if (!row.enabled) continue;
    const earliest = availableAfter(row.lastDay, date);
    for (let offset = 0; offset < 2; offset++) {
      const day = calendarDate(dayOrdinal(date) + offset);
      const at = fromLocalMinute(day, row.hour * 60) * 1000;
      if (at > seconds * 1000 && at >= earliest) {
        pending.push({ id: prefix + row.slot + "-" + day, at, practice: practices[row.practice] });
      }
    }
  }
  return pending;
}

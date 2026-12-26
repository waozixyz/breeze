import { parseJson, readData, service, signal, writeData } from "ziran";
import { isObject } from "ziran/json/json";
import { now, today } from "ziran/time/time";
import { practiceName } from "waozi/practice/embedded";
import { accountKey } from "../navigation/launcher-state";
import { legacySupplement } from "../migration/legacy";
import { t } from "../i18n/locale";
import {
  availableAfter, destination, limit, originalReminders, practices, prefix,
  readReminders, upcoming, type Reminder
} from "./rules";

const alarms = service("alarms");
function call(request: Record<string, unknown>) {
  const raw = alarms(JSON.stringify(request));
  const result = raw ? parseJson(raw).value : undefined;
  return isObject(result) ? result : undefined;
}
export const supported = signal(false);
export const visible = signal(false);
export const rows = signal<Reminder[]>([]);
export const notice = signal("");
export const denied = signal(false);
let scope = "";
let last = -1;
let language = -1;
let daily: boolean | undefined;
let absent = false;
let scheduleDay = 0;
let zone = "";
let damaged = false;
let dirty = true;
const applied = new Map<number, string>();

function cancel(slot: number) {
  return call({ op: "daily-cancel", id: prefix + slot })?.state === "cancelled";
}
export function clearPracticeAlarms() {
  if (!supported.value) return;
  if (daily) {
    for (let slot = 0; slot < limit; slot++) cancel(slot);
  } else call({ op: "replace", prefix, alarms: [] });
  applied.clear();
  dirty = true;
}
function restore(key: string) {
  visible.value = false;
  notice.value = "";
  scope = key;
  damaged = false;
  rows.value = [];
  dirty = true;
  if (!key) return;
  const raw = readData("breeze", "reminders-" + key, "");
  if (raw) {
    const saved = readReminders(raw);
    damaged = !saved;
    rows.value = saved ?? [];
  } else {
    const old = legacySupplement();
    if (old) rows.value = originalReminders(old.settings);
  }
}
export function showReminders() {
  if (scope && scope === accountKey() && !damaged) visible.value = true;
  else notice.value = "breaks_preferences_error";
}
export function authorize() {
  call({ op: "daily-authorize" });
  notice.value = "reminder_allow";
}
export function saveReminders(next: Reminder[]) {
  if (!visible.value || damaged || !scope || scope !== accountKey()) return;
  const text = JSON.stringify({ version: 1, rows: next });
  if (!readReminders(text)) return;
  const name = "reminders-" + scope;
  writeData("breeze", name, text);
  if (readData("breeze", name, "") !== text) {
    notice.value = "reminder_failed";
    return;
  }
  rows.value = next;
  dirty = true;
  notice.value = denied.value && next.some((row) => row.enabled) ? "reminder_allow" : "";
}

// Each rule has a stable slot. Editing one must not reschedule the other fifteen.
function apply(locale: number) {
  dirty = false;
  const date = today();
  scheduleDay = date;
  if (!daily) {
    const pending = upcoming(rows.value, date, now()).map((item) => ({
      id: item.id, at: item.at, title: t(locale, "reminder_title"),
      text: practiceName(item.practice, locale)
    }));
    if (call({ op: "replace", prefix, alarms: pending })?.state !== "replaced") {
      notice.value = "reminder_failed";
      dirty = true;
    }
    return;
  }
  for (let slot = 0; slot < limit; slot++) {
    const row = rows.value.find((item) => item.slot === slot);
    const key = row && row.enabled && !denied.value ? practices[row.practice] : "";
    const request = row && key ? JSON.stringify({
      op: "daily", id: prefix + slot, title: t(locale, "reminder_title"),
      text: practiceName(key, locale), open: prefix + slot + "-" + key,
      hour: row.hour, minute: 0, availableAfter: availableAfter(row.lastDay, date)
    }) : "";
    if (applied.get(slot) === request) continue;
    const ok = request ? parseJson(alarms(request) ?? "{}").value : undefined;
    if (request ? isObject(ok) && ok.state === "scheduled" : cancel(slot)) {
      applied.set(slot, request);
    } else {
      notice.value = "reminder_failed";
      dirty = true;
    }
  }
}

// Android consumes `opened` once. Route Habits and Practice from the same poll.
export function reminderTarget(locale: number, profileOpen = false): string {
  const second = now();
  if (absent || last === second) return "";
  if (last > second) dirty = true;
  last = second;
  const key = accountKey();
  // A settled, empty schedule has nothing to reschedule on a zone or
  // permission change. Still consume incoming Habits and Routines intents.
  if (daily && supported.value && !profileOpen && !visible.value && !dirty &&
      scope === key && !rows.value.some((row) => row.enabled)) {
    return openedTarget();
  }
  if (daily === undefined) {
    const test = call({ op: "daily-status" });
    daily = test?.state === "ready" || test?.error === "notifications-disabled";
  }
  const status = call({ op: daily ? "daily-status" : "status" });
  if (status === undefined) {
    absent = true;
    return "";
  }
  const blocked = status.error === "notifications-disabled";
  supported.value = blocked || status?.state === "ready";
  if (blocked !== denied.value) {
    denied.value = blocked;
    if (!blocked) notice.value = "";
    dirty = true;
  }
  if (scope !== key) restore(key);
  if (supported.value) {
    const localZone = String(status?.zone ?? "");
    if (dirty || locale !== language || scheduleDay !== today() || zone !== localZone) apply(locale);
    zone = localZone;
    language = locale;
  }
  return openedTarget();
}

function openedTarget(): string {
  if (!scope) return "";
  const opened = call({ op: "opened" })?.open;
  if (typeof opened === "string" && opened.startsWith("routine-")) return opened;
  return destination(opened, rows.value);
}

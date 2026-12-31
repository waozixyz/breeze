import { parseJson, readData, signal, writeData } from "ziran";
import { desktopActivity } from "ziran/desktop/desktop";
import { today } from "ziran/time/time";
import { accountKey } from "../navigation/launcher-state";
import { legacySetting, legacySupplement } from "../migration/legacy";
import {
  activeBreak,
  addLiveCounts,
  addHistoryDay,
  createEngine,
  dayCounts,
  defaultOptions,
  mergeBreakDays,
  normalizeHistory,
  observeActivity,
  postponeBreak,
  setDay,
  skipBreak,
  startBreak,
  takeBreak,
  importOptions,
  validOptions,
  setTimedMode,
  type BreakDayRow,
  type DayCounts,
  type DayHistory,
  validCounts,
  validHistory,
  type ReminderMode,
  type BreakEngine,
  type BreakOptions
} from "./rules";

// Other tasks merge legacy data through importBreakDays below.
export type { BreakDayRow, DayCounts, DayHistory };

export const breaksChanged = signal(0);
let identity = "";
let historyImported = false;
let engine = createEngine(defaultOptions());
let error = "";
let available = false;
let nextPoll = 0;
let nextSave = 0;
let paused = false;
let announce: () => void = () => {};

function restore(): void {
  error = "";
  const saved = readData("breeze", "breaks-" + identity, "");
  const value = saved ? parseJson(saved).value : undefined;
  const options = saved
    ? (value as { options?: unknown } | undefined)?.options
    : importOptions(legacySetting);
  if (!validOptions(options)) {
    // Keep the original bytes and show an actionable error; never overwrite a
    // damaged preference record with defaults.
    engine = createEngine(defaultOptions());
    error = "preferences";
    return;
  }
  engine = createEngine(options);
  setDay(engine, today());
  if (value && typeof value === "object" && !Array.isArray(value)) {
    const state = value as {
      day?: number;
      active?: number;
      skipped?: boolean;
      counts?: unknown;
      week?: unknown;
      historyVersion?: number;
    };
    // The original boolean marker was written even when the date mismatch
    // discarded every legacy row. Retry those upgrades once.
    historyImported = state.historyVersion === 2;
    const baseline =
      state.day !== undefined ||
      state.active !== undefined ||
      state.skipped !== undefined;
    if (
      (baseline || state.counts !== undefined || state.week !== undefined) &&
      ((baseline &&
        (!Number.isInteger(state.day) ||
          typeof state.active !== "number" ||
          !Number.isInteger(state.active) ||
          state.active < 0 ||
          state.active > 9007199254740991 ||
          typeof state.skipped !== "boolean")) ||
        (state.counts !== undefined && !validCounts(state.counts)) ||
        (state.week !== undefined && !validHistory(state.week)))
    ) {
      error = "preferences";
      return;
    }
    if (state.week !== undefined && validHistory(state.week)) {
      engine.week = normalizeHistory(state.week);
    }
    if (
      state.day === engine.day &&
      typeof state.active === "number" &&
      Number.isInteger(state.active) &&
      state.active >= 0 &&
      state.active <= 9007199254740991 &&
      typeof state.skipped === "boolean"
    ) {
      engine.timers[2].active = state.active;
      engine.timers[2].skipped = state.skipped;
      // Same local day: the saved counters are today's numbers.
      if (state.counts !== undefined && validCounts(state.counts)) {
        addLiveCounts(engine, state.counts);
      }
    } else if (
      Number.isInteger(state.day) &&
      (state.day as number) > 0 &&
      (state.day as number) < engine.day &&
      state.counts !== undefined &&
      validCounts(state.counts)
    ) {
      // Restart after midnight: keep the finished day in the window.
      addHistoryDay(engine, state.day as number, state.counts);
    }
  } else {
    const day = Number(legacySetting("break_daily_state_day"));
    const active = Number(legacySetting("break_daily_state_active"));
    if (
      day === engine.day &&
      Number.isFinite(active) &&
      active >= 0 &&
      active <= 86400
    ) {
      engine.timers[2].active = active * 1000;
      engine.timers[2].skipped = legacySetting("break_daily_state_skipped") === "1";
    }
  }
}

function save(): void {
  if (!identity || error === "preferences" || identity !== accountKey()) {
    return;
  }
  writeData(
    "breeze",
    "breaks-" + identity,
    JSON.stringify({
      options: engine.options,
      day: engine.day,
      active: engine.timers[2].active,
      skipped: engine.timers[2].skipped,
      counts: dayCounts(engine),
      week: engine.week,
      historyVersion: historyImported ? 2 : 0
    })
  );
}

/**
 * Merge legacy `break_days` rows for this account into the seven-day history.
 * Store the import marker together with today’s counters. Reopening after
 * an interrupted write either reapplies both or sees both in place.
 */
export function importBreakDays(rows: BreakDayRow[], day: number): boolean {
  if (
    historyImported ||
    !identity ||
    identity !== accountKey() ||
    error === "preferences" ||
    !Array.isArray(rows) ||
    !Number.isInteger(day) ||
    day <= 0
  ) {
    return false;
  }
  const merged = mergeBreakDays(engine.week, rows, day);
  if (!validHistory(merged.history)) {
    return false;
  }
  engine.week = merged.history;
  addLiveCounts(engine, merged.todayCounts);
  historyImported = true;
  save();
  breaksChanged.value++;
  return true;
}

export function reminderEngine(): BreakEngine {
  breaksChanged.value;
  return engine;
}

export function reminderStatus(): string {
  breaksChanged.value;
  if (error) {
    return error;
  }
  if (!available) {
    return "unavailable";
  }
  if (engine.options.block > 0 || engine.options.sounds) {
    return "advanced";
  }
  return "";
}

export function reminderIndex(): number {
  breaksChanged.value;
  return !identity ||
    paused ||
    engine.mode !== "normal" ||
    reminderStatus() ||
    !engine.options.enabled
    ? -1
    : activeBreak(engine);
}

export function reminderMode(mode: ReminderMode): void {
  if (!identity || identity !== accountKey() || error === "preferences") return;
  if (mode === "normal") {
    engine.mode = "normal";
    engine.modeUntil = 0;
    engine.previous = undefined;
    engine.serial++;
  } else {
    if (reminderStatus() || !engine.options.enabled) return;
    const sample = desktopActivity();
    if (!sample.ok) return;
    setTimedMode(engine, mode, sample, 15 * 60 * 1000);
  }
  nextPoll = 0;
  breaksChanged.value++;
}

export function setReminderAnnouncement(callback: () => void): void {
  announce = callback;
}

export function configureReminders(options: BreakOptions): void {
  if (
    !identity ||
    identity !== accountKey() ||
    error === "preferences" ||
    !validOptions(options)
  ) {
    return;
  }
  engine.options = options;
  engine.previous = undefined;
  save();
  nextPoll = 0;
  breaksChanged.value++;
}

export function reminderAction(action: string): void {
  if (!identity || identity !== accountKey()) {
    return;
  }
  const index = activeBreak(engine);
  if (
    action === "rest" &&
    !reminderStatus() &&
    engine.options.enabled &&
    engine.options.timers[1].enabled
  ) {
    startBreak(engine, 1);
  } else if (index >= 0) {
    const options = engine.options.timers[index];
    if (action === "start") {
      startBreak(engine, index);
    }
    if (action === "skip" && options.showSkip) {
      skipBreak(engine, index);
    }
    if (action === "postpone" && options.showPostpone) {
      postponeBreak(engine, index);
    }
    if (action === "done" && index === 2) {
      takeBreak(engine, index);
    }
  }
  save();
  breaksChanged.value++;
}

/** When remindersFrame() next looks at the activity on this device. */
export function remindersDue(): number {
  return identity ? nextPoll : Infinity;
}

export function remindersFrame(time: number, practicing: boolean): boolean {
  const key = accountKey();
  let changed = false;
  if (key !== identity) {
    identity = key;
    historyImported = false;
    engine = createEngine(defaultOptions());
    if (key) {
      restore();
    } else {
      error = "";
    }
    nextPoll = nextSave = 0;
    changed = true;
  }
  const pauseChanged = paused !== practicing;
  if (pauseChanged) {
    // Pausing affects only notice visibility. Avoid rebuilding the runner
    // just after Start when there is no break to hide or restore.
    const previousNotice = reminderIndex();
    paused = practicing;
    changed = changed || previousNotice !== reminderIndex();
  }
  if (!identity || time < nextPoll) {
    if (changed) {
      breaksChanged.value++;
    }
    return changed;
  }
  nextPoll = time + 1000;
  if (!historyImported) {
    const saved = legacySupplement();
    if (saved && importBreakDays(saved.breaks, today())) changed = true;
  }
  const sample = desktopActivity();
  const beforeStatus = reminderStatus();
  available = sample.ok;
  if (error !== "preferences") {
    error = sample.ok ? "" : sample.error;
  }
  changed = changed || beforeStatus !== reminderStatus();
  const serial = engine.serial;
  const before = activeBreak(engine);
  changed = setDay(engine, today()) || changed;
  if (sample.ok && !reminderStatus()) {
    observeActivity(engine, sample, practicing);
  } else {
    engine.previous = undefined;
  }
  if (engine.serial !== serial) {
    changed = true;
    if (activeBreak(engine) >= 0 && !practicing && engine.mode === "normal") {
      announce();
    }
  }
  if (before !== activeBreak(engine)) {
    changed = true;
  }
  if (time >= nextSave || changed || pauseChanged) {
    save();
    nextSave = time + 15000;
  }
  // Only a visible countdown needs second-by-second redraws.
  changed = changed || reminderIndex() >= 0 || engine.mode !== "normal";
  if (changed) {
    breaksChanged.value++;
  }
  return changed;
}

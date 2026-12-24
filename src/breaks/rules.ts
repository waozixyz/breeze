// Local reminder decisions. Only the host supplies idle and monotonic clocks;
// rendering cadence, civil time and application focus never stand in for input.
import { calendarDate, dayOrdinal } from "ziran/time/calendar";

export type Activity = { idleMs: number; elapsedMs: number; awakeMs: number };
export type ReminderMode = "normal" | "quiet" | "suspended";
export type TimerOptions = {
  enabled: boolean;
  limit: number;
  duration: number;
  postpone: number;
  maxPrompts: number;
  showSkip: boolean;
  showPostpone: boolean;
};
export type BreakOptions = {
  enabled: boolean;
  reading: boolean;
  microCounts: boolean;
  block: number;
  sounds: boolean;
  timers: TimerOptions[];
};
export type Timer = {
  active: number;
  state: string;
  snooze: number;
  prompted: number;
  prompts: number;
  idleLatched: boolean;
  skipped: boolean;
  taken: number;
  natural: number;
  skippedCount: number;
  postponed: number;
};
export type DayCounts = {
  taken: number;
  natural: number;
  skipped: number;
  postponed: number;
};
export type DayHistory = { day: number; counts: DayCounts[] };
export type WeekTotals = { taken: number; skipped: number; postponed: number };
/** One legacy `break_days(user_id, local_date, break_type, ...)` row. */
export type BreakDayRow = {
  localDate: string;
  breakType: number;
  taken?: number;
  natural?: number;
  skipped?: number;
  postponed?: number;
  updatedAt?: number;
};
export type BreakEngine = {
  options: BreakOptions;
  timers: Timer[];
  /** Completed local days, ascending, at most the last seven. */
  week: DayHistory[];
  day: number;
  mode: ReminderMode;
  modeUntil: number;
  previous: Activity | undefined;
  readingActive: boolean;
  serial: number;
};

export const timerNames = ["micro", "rest", "daily"];

const historyDays = 7;
const countLimit = 1000000;

export function defaultOptions(): BreakOptions {
  return {
    enabled: false,
    reading: false,
    microCounts: false,
    block: 0,
    sounds: false,
    timers: [
      {
        enabled: true,
        limit: 180,
        duration: 30,
        postpone: 150,
        maxPrompts: 0,
        showSkip: true,
        showPostpone: true
      },
      {
        enabled: true,
        limit: 2700,
        duration: 600,
        postpone: 180,
        maxPrompts: 3,
        showSkip: true,
        showPostpone: true
      },
      {
        enabled: true,
        limit: 14400,
        duration: 0,
        postpone: 1200,
        maxPrompts: 3,
        showSkip: true,
        showPostpone: true
      }
    ]
  };
}

/** Preserve the released setting names and reject malformed legacy values. */
export function importOptions(
  read: (key: string) => string | undefined
): BreakOptions | undefined {
  const options = defaultOptions();
  let valid = true;
  const boolean = (key: string, initial: boolean): boolean => {
    const value = read(key);
    if (value === undefined) {
      return initial;
    }
    if (value !== "0" && value !== "1") {
      valid = false;
    }
    return value === "1";
  };
  const number = (key: string, initial: number): number => {
    const value = read(key);
    if (value === undefined) {
      return initial;
    }
    if (value.trim() === "") {
      valid = false;
    }
    return Number(value);
  };
  options.enabled = boolean("breaks_enabled", false);
  options.reading = boolean("break_reading_mode", false);
  options.microCounts = boolean("break_micro_counts_as_activity", false);
  options.block = number("break_block_mode", 0);
  options.sounds = boolean(
    "break_sounds_enabled",
    read("breaks_enabled") !== undefined
  );
  for (let index = 0; index < 3; index++) {
    const prefix = "break_" + timerNames[index] + "_";
    const entry = options.timers[index];
    entry.enabled = boolean(prefix + "enabled", entry.enabled);
    entry.limit = number(prefix + "limit", entry.limit);
    entry.duration = number(prefix + "duration", entry.duration);
    entry.postpone = number(prefix + "postpone", entry.postpone);
    entry.maxPrompts = number(prefix + "max_prompts", entry.maxPrompts);
    entry.showSkip = boolean(prefix + "show_skip", entry.showSkip);
    entry.showPostpone = boolean(prefix + "show_postpone", entry.showPostpone);
  }
  return valid && validOptions(options) ? options : undefined;
}

function timer(): Timer {
  return {
    active: 0,
    state: "running",
    snooze: 0,
    prompted: 0,
    prompts: 0,
    idleLatched: false,
    skipped: false,
    taken: 0,
    natural: 0,
    skippedCount: 0,
    postponed: 0
  };
}

export function createEngine(options: BreakOptions): BreakEngine {
  return {
    options,
    timers: [timer(), timer(), timer()],
    week: [],
    day: 0,
    mode: "normal",
    modeUntil: 0,
    previous: undefined,
    readingActive: false,
    serial: 0
  };
}

/** Snapshot today's per-timer counters exactly as the timers hold them. */
export function dayCounts(engine: BreakEngine): DayCounts[] {
  return engine.timers.map((current) => ({
    taken: current.taken,
    natural: current.natural,
    skipped: current.skippedCount,
    postponed: current.postponed
  }));
}

/** Add converted counters onto the live timers, clamped to sane values. */
export function addLiveCounts(engine: BreakEngine, counts: DayCounts[]): void {
  for (let index = 0; index < 3 && index < counts.length; index++) {
    const added = counts[index];
    if (!added) continue;
    const current = engine.timers[index];
    current.taken = Math.min(countLimit, current.taken + added.taken);
    current.natural = Math.min(countLimit, current.natural + added.natural);
    current.skippedCount = Math.min(
      countLimit,
      current.skippedCount + added.skipped
    );
    current.postponed = Math.min(
      countLimit,
      current.postponed + added.postponed
    );
  }
}

/** Replace or append one completed day, keep ascending order and the window. */
export function addHistoryDay(
  engine: BreakEngine,
  day: number,
  counts: DayCounts[]
): void {
  const entries = engine.week.filter((entry) => entry.day !== day);
  entries.push({ day, counts: counts.map((entry) => ({ ...entry })) });
  entries.sort((first, second) => first.day - second.day);
  engine.week = entries.slice(-historyDays);
}

/** Sort ascending, drop repeated days keeping the newest, keep the last seven. */
export function normalizeHistory(history: DayHistory[]): DayHistory[] {
  const entries = history.slice();
  entries.sort((first, second) => first.day - second.day);
  const unique: DayHistory[] = [];
  for (const entry of entries) {
    const previous = unique[unique.length - 1];
    if (previous && previous.day === entry.day) {
      unique[unique.length - 1] = entry;
    } else {
      unique.push(entry);
    }
  }
  return unique.slice(-historyDays);
}

/** Last 7 days for one timer; taken includes natural. Empty means no data. */
export function weekTotals(
  engine: BreakEngine,
  index: number
): WeekTotals | undefined {
  let taken = 0;
  let skipped = 0;
  let postponed = 0;
  const current = engine.timers[index];
  if (current) {
    taken += current.taken + current.natural;
    skipped += current.skippedCount;
    postponed += current.postponed;
  }
  const first = engine.day ? calendarDate(dayOrdinal(engine.day) - historyDays + 1) : 0;
  for (const entry of engine.week) {
    if (entry.day < first || entry.day >= engine.day) continue;
    const counts = entry.counts[index];
    if (!counts) continue;
    taken += counts.taken + counts.natural;
    skipped += counts.skipped;
    postponed += counts.postponed;
  }
  return taken === 0 && skipped === 0 && postponed === 0
    ? undefined
    : { taken, skipped, postponed };
}

export function setTimedMode(
  engine: BreakEngine,
  mode: ReminderMode,
  sample: Activity,
  durationMs: number
): void {
  if (mode !== "normal" && (!Number.isFinite(durationMs) || durationMs <= 0)) {
    return;
  }
  engine.mode = mode;
  engine.modeUntil = mode === "normal" ? 0 : sample.elapsedMs + durationMs;
  // Start from the actual host sample, without assigning the preceding gap to
  // either mode. A suspended interval cannot seed continuous reading activity.
  engine.previous = sample;
  if (mode === "suspended") engine.readingActive = false;
  engine.serial++;
}

export function activeBreak(engine: BreakEngine): number {
  // Daily limit takes precedence over rest and micro reminders.
  for (let index = 2; index >= 0; index--) {
    const current = engine.timers[index];
    if (
      engine.options.timers[index].enabled &&
      (current.state === "breaking" || current.state === "prompting")
    ) {
      return index;
    }
  }
  return -1;
}

function reset(current: Timer): void {
  current.active = 0;
  current.state = "running";
  current.snooze = 0;
  current.prompted = 0;
  current.prompts = 0;
}

export function takeBreak(engine: BreakEngine, index: number, natural = false): void {
  const current = engine.timers[index];
  reset(current);
  if (natural) {
    current.natural++;
  } else {
    current.taken++;
  }
  current.idleLatched = true;
  if (
    index === 1 &&
    engine.options.timers[0].enabled &&
    engine.timers[0].state !== "breaking"
  ) {
    reset(engine.timers[0]);
  }
  if (
    index === 0 &&
    engine.options.microCounts &&
    engine.options.timers[2].enabled &&
    !engine.timers[2].skipped
  ) {
    engine.timers[2].active += engine.options.timers[0].duration * 1000;
  }
  engine.serial++;
}

export function startBreak(engine: BreakEngine, index: number): void {
  for (let other = 0; other < 3; other++) {
    if (other !== index && engine.timers[other].state === "breaking") {
      reset(engine.timers[other]);
    }
  }
  const current = engine.timers[index];
  current.state = "breaking";
  current.prompted = 0;
  current.idleLatched = false;
  if (index === 1) {
    engine.readingActive = false;
  }
  engine.serial++;
}

export function skipBreak(engine: BreakEngine, index: number): void {
  const current = engine.timers[index];
  reset(current);
  current.skippedCount++;
  current.skipped = index === 2;
  engine.serial++;
}

export function postponeBreak(engine: BreakEngine, index: number): void {
  const current = engine.timers[index];
  current.state = "snoozed";
  current.snooze = engine.options.timers[index].postpone * 1000;
  current.prompted = 0;
  current.prompts = 0;
  current.postponed++;
  engine.serial++;
}

function due(engine: BreakEngine, index: number): void {
  if (engine.mode === "quiet") {
    return;
  }
  const options = engine.options.timers[index];
  const current = engine.timers[index];
  if (
    index === 0 &&
    engine.options.timers[1].enabled &&
    engine.timers[1].active >= (engine.options.timers[1].limit - 30) * 1000
  ) {
    reset(current);
    startBreak(engine, 1);
  } else if (options.maxPrompts === 0) {
    startBreak(engine, index);
  } else {
    current.state = "prompting";
    current.prompts = 1;
    current.prompted = 0;
    engine.serial++;
  }
}

export function setDay(engine: BreakEngine, day: number): boolean {
  if (engine.day === day) {
    return false;
  }
  // Move the finished day into the rolling window before the counters clear.
  if (engine.day !== 0) {
    addHistoryDay(engine, engine.day, dayCounts(engine));
  }
  engine.day = day;
  // A point sample cannot allocate an unsampled interval across local days.
  // Establish a fresh baseline instead of charging yesterday to today's limit.
  engine.previous = undefined;
  engine.readingActive = false;
  for (let index = 0; index < 3; index++) {
    const current = engine.timers[index];
    current.taken = current.natural = current.skippedCount = current.postponed = 0;
  }
  reset(engine.timers[2]);
  engine.timers[2].skipped = false;
  return true;
}

/** Strict structure for one saved day's per-timer counters. */
export function validCounts(value: unknown): value is DayCounts[] {
  if (!Array.isArray(value) || value.length !== 3) {
    return false;
  }
  for (const entry of value) {
    if (entry === null || typeof entry !== "object" || Array.isArray(entry)) {
      return false;
    }
    const counts = entry as DayCounts;
    for (const key of ["taken", "natural", "skipped", "postponed"]) {
      const count = counts[key as "taken"];
      if (!Number.isInteger(count) || count < 0 || count > countLimit) {
        return false;
      }
    }
  }
  return true;
}

/** Strict structure for the saved seven-day window. */
export function validHistory(value: unknown): value is DayHistory[] {
  if (!Array.isArray(value) || value.length > historyDays) {
    return false;
  }
  for (const entry of value) {
    if (entry === null || typeof entry !== "object" || Array.isArray(entry)) {
      return false;
    }
    const day = (entry as DayHistory).day;
    if (
      !Number.isInteger(day) ||
      day <= 0 ||
      day > 99999999 ||
      !validCounts((entry as DayHistory).counts)
    ) {
      return false;
    }
  }
  return true;
}

/** Strictly validate one legacy `break_days` row; damaged rows are skipped. */
export function parseBreakDayRow(
  row: BreakDayRow
): { day: number; index: number; counts: DayCounts } | undefined {
  if (row === null || typeof row !== "object" || Array.isArray(row)) {
    return undefined;
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(row.localDate));
  if (!match) {
    return undefined;
  }
  const date =
    Number(match[1]) * 10000 + Number(match[2]) * 100 + Number(match[3]);
  const day = dayOrdinal(date);
  if (date < 10101 || !Number.isInteger(day) || calendarDate(day) !== date) {
    return undefined;
  }
  const index = row.breakType;
  if (index !== 0 && index !== 1 && index !== 2) {
    return undefined;
  }
  const counts: DayCounts = { taken: 0, natural: 0, skipped: 0, postponed: 0 };
  for (const key of ["taken", "natural", "skipped", "postponed"] as const) {
    const value = row[key];
    if (value === undefined || value === null) continue;
    if (!Number.isInteger(value) || value < 0 || value > countLimit) {
      return undefined;
    }
    counts[key] = value;
  }
  if (
    row.updatedAt !== undefined &&
    row.updatedAt !== null &&
    (!Number.isInteger(row.updatedAt) || row.updatedAt < 0)
  ) {
    return undefined;
  }
  // The controller and persisted history use local dates (YYYYMMDD).
  return { day: date, index, counts };
}

/**
 * Merge legacy `break_days` rows into the rolling window. Rows for completed
 * days fill missing days without overwriting recorded history; rows for today
 * come back separately for the caller to add to the live timers. Rows outside
 * the seven-day window are dropped and malformed rows are skipped.
 */
export function mergeBreakDays(
  history: DayHistory[],
  rows: BreakDayRow[],
  today: number
): { history: DayHistory[]; todayCounts: DayCounts[] } {
  const merged = new Map<number, DayCounts[]>();
  for (const entry of history) {
    merged.set(entry.day, entry.counts.map((counts) => ({ ...counts })));
  }
  const recorded = new Set<number>(merged.keys());
  const empty = (): DayCounts => ({
    taken: 0,
    natural: 0,
    skipped: 0,
    postponed: 0
  });
  const todayCounts: DayCounts[] = [empty(), empty(), empty()];
  if (!Number.isInteger(today) || today <= 0) {
    return { history: normalizeHistory(history), todayCounts };
  }
  const first = calendarDate(dayOrdinal(today) - historyDays + 1);
  const revisions = new Map<number, number>();
  for (const row of Array.isArray(rows) ? rows : []) {
    const parsed = parseBreakDayRow(row);
    if (!parsed || parsed.day < first || parsed.day > today) {
      continue;
    }
    const revision =
      row.updatedAt === undefined || row.updatedAt === null ? 0 : row.updatedAt;
    const key = parsed.day * 3 + parsed.index;
    const seen = revisions.get(key);
    if (seen !== undefined && revision < seen) {
      continue;
    }
    revisions.set(key, revision);
    if (parsed.day === today) {
      todayCounts[parsed.index] = parsed.counts;
      continue;
    }
    // Days this Breeze already recorded stay untouched; imports fill gaps.
    if (recorded.has(parsed.day)) {
      continue;
    }
    let counts = merged.get(parsed.day);
    if (!counts) {
      counts = [empty(), empty(), empty()];
      merged.set(parsed.day, counts);
    }
    counts[parsed.index] = parsed.counts;
  }
  const result: DayHistory[] = [];
  for (const entry of merged) {
    if (entry[0] >= first && entry[0] < today) {
      result.push({ day: entry[0], counts: entry[1] });
    }
  }
  return { history: normalizeHistory(result), todayCounts };
}

export function observeActivity(
  engine: BreakEngine,
  sample: Activity,
  paused: boolean
): void {
  const previous = engine.previous;
  engine.previous = sample;
  if (
    engine.mode !== "normal" &&
    engine.modeUntil > 0 &&
    sample.elapsedMs >= engine.modeUntil
  ) {
    const suspended = engine.mode === "suspended";
    engine.mode = "normal";
    engine.modeUntil = 0;
    engine.serial++;
    // The final unsampled portion of a suspended interval is still excluded.
    if (suspended) return;
  }
  if (!previous || paused || !engine.options.enabled || engine.mode === "suspended") {
    engine.readingActive = false;
    return;
  }
  const elapsed = sample.elapsedMs - previous.elapsedMs;
  const awake = sample.awakeMs - previous.awakeMs;
  if (elapsed < 0 || awake < 0 || elapsed === 0) {
    return;
  }
  const suspended = Math.max(0, elapsed - awake);
  const input = sample.idleMs < 1000;
  const resting =
    engine.options.timers[1].enabled && engine.timers[1].state === "breaking";
  if (input) {
    engine.readingActive = !resting;
    for (const current of engine.timers) {
      current.idleLatched = false;
    }
  }
  if (suspended > 1000) {
    engine.readingActive = false;
  }
  if (resting) {
    engine.readingActive = false;
  }
  const reading = engine.options.reading && engine.readingActive;
  const absence = reading ? suspended : Math.max(sample.idleMs - 1000, suspended);
  // A point sample cannot prove continuous activity during an unsampled stall.
  const worked = reading ? awake : input ? Math.min(awake, 1000) : 0;
  const selected = activeBreak(engine);
  for (let index = 0; index < 3; index++) {
    const options = engine.options.timers[index];
    const current = engine.timers[index];
    if (!options.enabled || current.skipped) {
      continue;
    }
    if (
      options.duration > 0 &&
      !current.idleLatched &&
      absence >= options.duration * 1000
    ) {
      takeBreak(engine, index, current.state !== "breaking");
      continue;
    }
    if (selected >= 0 && selected !== index) {
      continue;
    }
    if (current.state === "running") {
      current.active += worked;
      if (options.limit > 0 && current.active >= options.limit * 1000) {
        due(engine, index);
      }
    } else if (current.state === "snoozed") {
      current.snooze = Math.max(0, current.snooze - elapsed);
      if (current.snooze === 0) {
        due(engine, index);
      }
    } else if (current.state === "prompting") {
      current.prompted += elapsed;
      if (current.prompted >= 30000) {
        current.prompted = 0;
        current.prompts++;
        if (current.prompts >= options.maxPrompts) {
          startBreak(engine, index);
        } else {
          engine.serial++;
        }
      }
    }
  }
}

/** Strict persisted preferences: never coerce corrupt or unsupported values. */
export function validOptions(value: unknown): value is BreakOptions {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }
  const options = value as BreakOptions;
  if (
    typeof options.enabled !== "boolean" ||
    typeof options.reading !== "boolean" ||
    typeof options.microCounts !== "boolean" ||
    typeof options.sounds !== "boolean" ||
    !Number.isInteger(options.block) ||
    options.block < 0 ||
    options.block > 2 ||
    !Array.isArray(options.timers) ||
    options.timers.length !== 3
  ) {
    return false;
  }
  for (let index = 0; index < 3; index++) {
    const entry = options.timers[index];
    if (
      !entry ||
      typeof entry.enabled !== "boolean" ||
      typeof entry.showSkip !== "boolean" ||
      typeof entry.showPostpone !== "boolean"
    ) {
      return false;
    }
    for (const key of ["limit", "duration", "postpone", "maxPrompts"]) {
      const count = entry[key as "limit"];
      const maximum = key === "maxPrompts" ? 10 : 86400;
      if (!Number.isInteger(count) || count < 0 || count > maximum) {
        return false;
      }
    }
  }
  return true;
}

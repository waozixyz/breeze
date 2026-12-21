// Local reminder decisions. Only the host supplies idle and monotonic clocks;
// rendering cadence, civil time and application focus never stand in for input.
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
export type BreakEngine = {
  options: BreakOptions;
  timers: Timer[];
  day: number;
  mode: ReminderMode;
  modeUntil: number;
  previous: Activity | undefined;
  readingActive: boolean;
  serial: number;
};

export const timerNames = ["micro", "rest", "daily"];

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
    day: 0,
    mode: "normal",
    modeUntil: 0,
    previous: undefined,
    readingActive: false,
    serial: 0
  };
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

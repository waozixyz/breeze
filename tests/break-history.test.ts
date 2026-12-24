import { print } from "ziran";
import {
  addHistoryDay,
  addLiveCounts,
  createEngine,
  dayCounts,
  defaultOptions,
  mergeBreakDays,
  normalizeHistory,
  parseBreakDayRow,
  postponeBreak,
  setDay,
  skipBreak,
  takeBreak,
  validCounts,
  validHistory,
  weekTotals,
  type BreakDayRow,
  type DayCounts,
  type DayHistory
} from "../src/breaks/rules";

function check(condition: boolean, message: string): void {
  if (!condition) {
    throw message;
  }
}

const zero = (): DayCounts => ({
  taken: 0,
  natural: 0,
  skipped: 0,
  postponed: 0
});

// A fresh identity has no statistics at all.
const fresh = createEngine(defaultOptions());
check(fresh.week.length === 0, "A new engine keeps no history");
check(weekTotals(fresh, 1) === undefined, "No data must stay empty");

// Midnight moves the finished day into the window before clearing counters.
const engine = createEngine(defaultOptions());
setDay(engine, 20261201);
takeBreak(engine, 0);
postponeBreak(engine, 0);
takeBreak(engine, 1, true);
skipBreak(engine, 2);
const snapshot = dayCounts(engine);
check(
  snapshot[0].taken === 1 &&
    snapshot[0].postponed === 1 &&
    snapshot[1].natural === 1 &&
    snapshot[2].skipped === 1,
  "Snapshots preserve today's per-timer counters"
);
setDay(engine, 20261202);
check(
  engine.week.length === 1 &&
    engine.week[0].day === 20261201 &&
    engine.week[0].counts[0].taken === 1 &&
    engine.week[0].counts[0].postponed === 1 &&
    engine.week[0].counts[1].natural === 1 &&
    engine.week[0].counts[2].skipped === 1,
  "Rollover keeps the finished day's taken, natural, skipped and postponed"
);
check(
  engine.timers[0].taken === 0 && engine.timers[2].skippedCount === 0,
  "Counters clear after the day is stored"
);

// The week view adds today's live counters to the stored days.
takeBreak(engine, 0, true);
const todayTotals = weekTotals(engine, 0);
check(
  todayTotals !== undefined &&
    todayTotals.taken === 2 &&
    todayTotals.skipped === 0 &&
    todayTotals.postponed === 1,
  "Weekly taken includes natural rests plus today"
);
check(
  weekTotals(engine, 1)!.taken === 1 && weekTotals(engine, 2)!.skipped === 1,
  "Weekly totals aggregate the stored days"
);

// The window keeps only the last seven days.
for (let day = 20261203; day <= 20261213; day++) {
  setDay(engine, day);
  takeBreak(engine, 1);
}
check(
  engine.week.length === 7 &&
    engine.week[0].day === 20261206 &&
    engine.week[6].day === 20261212,
  "Only the last seven days remain in the window"
);
check(
  validHistory(JSON.parse(JSON.stringify(engine.week))),
  "A saved window validates strictly"
);

check(weekTotals(engine, 1)!.taken === 7, "Today counts as one of seven days");
setDay(engine, 20270101);
check(weekTotals(engine, 1) === undefined, "A long gap expires stale counters");
const newYear = mergeBreakDays([], [
  { localDate: "2026-12-26", breakType: 0, taken: 1 },
  { localDate: "2026-12-25", breakType: 0, taken: 2 }
], 20270101);
check(newYear.history.length === 1 && newYear.history[0].day === 20261226,
  "The week crosses a year boundary");
const leap = mergeBreakDays([], [
  { localDate: "2024-02-29", breakType: 0, taken: 1 },
  { localDate: "2024-02-28", breakType: 0, taken: 2 }
], 20240306);
check(leap.history.length === 1 && leap.history[0].day === 20240229,
  "Leap day counts in a seven-day window");

// Normalizing sorts ascending, keeps the newest repeat and trims the window.
const messy: DayHistory[] = [];
for (let day = 1; day <= 9; day++) {
  messy.push({ day, counts: [zero(), zero(), zero()] });
}
messy.push({ day: 9, counts: [{ taken: 4, natural: 0, skipped: 0, postponed: 0 }, zero(), zero()] });
const clean = normalizeHistory(messy);
check(
  clean.length === 7 &&
    clean[0].day === 3 &&
    clean[6].day === 9 &&
    clean[6].counts[0].taken === 4,
  "Normalization sorts, deduplicates and trims"
);

// Strict validators never coerce damaged values.
check(validCounts([zero(), zero(), zero()]), "Valid counts accept");
check(
  !validCounts([zero(), zero()]) &&
    !validCounts([{ taken: -1, natural: 0, skipped: 0, postponed: 0 }, zero(), zero()]) &&
    !validCounts([{ taken: 0.5, natural: 0, skipped: 0, postponed: 0 }, zero(), zero()]) &&
    !validCounts([
      { taken: 1000001, natural: 0, skipped: 0, postponed: 0 },
      zero(),
      zero()
    ]),
  "Counters reject wrong shapes and out-of-range values"
);
check(
  !validHistory(new Array(8).fill({ day: 1, counts: [zero(), zero(), zero()] })) &&
    !validHistory([{ day: 0, counts: [zero(), zero(), zero()] }]) &&
    !validHistory([{ day: 1, counts: [zero(), zero()] }]),
  "History rejects oversized windows and damaged days"
);

// Live counters add with clamping, as a restart restore does.
const live = createEngine(defaultOptions());
addLiveCounts(live, [
  { taken: 2, natural: 1, skipped: 0, postponed: 3 },
  zero(),
  { taken: 0, natural: 0, skipped: 5, postponed: 0 }
]);
check(
  live.timers[0].taken === 2 &&
    live.timers[0].natural === 1 &&
    live.timers[0].postponed === 3 &&
    live.timers[2].skippedCount === 5,
  "Restored counters land on the live timers"
);
live.timers[0].taken = 999999;
addLiveCounts(live, [{ taken: 5, natural: 0, skipped: 0, postponed: 0 }, zero(), zero()]);
const clamped: number = live.timers[0].taken;
check(clamped === 1000000, "Counters clamp to sane values");

// Legacy break_days rows parse strictly against the shared calendar.
const day22 = 20261222;
const good = parseBreakDayRow({
  localDate: "2026-12-22",
  breakType: 1,
  taken: 3,
  natural: 1,
  skipped: 2,
  postponed: 4,
  updatedAt: 9
});
check(
  good !== undefined &&
    good.day === day22 &&
    good.index === 1 &&
    good.counts.taken === 3 &&
    good.counts.natural === 1,
  "A legacy row converts local_date to the same date as the live timers"
);
check(
  parseBreakDayRow({ localDate: "2026-13-40", breakType: 0 }) === undefined &&
    parseBreakDayRow({ localDate: "not-a-date", breakType: 0 }) === undefined &&
    parseBreakDayRow({ localDate: "2026-12-22", breakType: 3 }) === undefined &&
    parseBreakDayRow({ localDate: "2026-12-22", breakType: 0, taken: -1 }) ===
      undefined &&
    parseBreakDayRow({ localDate: "2026-12-22", breakType: 0, taken: 1.5 }) ===
      undefined &&
    parseBreakDayRow({ localDate: "2026-12-22", breakType: 0, updatedAt: -2 }) ===
      undefined,
  "Malformed rows are rejected"
);

// Merging fills the window, keeps the newest revision and skips bad rows.
const today = 20261223;
const rows: BreakDayRow[] = [
  { localDate: "2026-12-22", breakType: 0, taken: 2, postponed: 1 },
  { localDate: "2026-12-22", breakType: 0, taken: 9, updatedAt: 2 },
  { localDate: "2026-12-22", breakType: 0, taken: 3, postponed: 5, updatedAt: 5 },
  { localDate: "2026-12-22", breakType: 1, natural: 1 },
  { localDate: "2026-12-17", breakType: 2, skipped: 6 },
  { localDate: "2026-12-16", breakType: 0, taken: 9 },
  { localDate: "2026-12-30", breakType: 0, taken: 9 },
  { localDate: "garbage", breakType: 0, taken: 9 },
  { localDate: "2026-12-23", breakType: 2, taken: 4, updatedAt: 1 },
  { localDate: "2026-12-23", breakType: 2, taken: 1, updatedAt: 2 }
];
const importer = createEngine(defaultOptions());
const merged = mergeBreakDays(importer.week, rows, today);
check(
  merged.history.length === 2,
  "Only days inside the seven-day window are kept"
);
check(
  merged.history[0].day === 20261217 &&
    merged.history[0].counts[2].skipped === 6,
  "The oldest day of the window is kept"
);
check(
  merged.history[1].day === day22 &&
    merged.history[1].counts[0].taken === 3 &&
    merged.history[1].counts[0].postponed === 5 &&
    merged.history[1].counts[0].natural === 0 &&
    merged.history[1].counts[1].natural === 1,
  "The newest revision per day and timer replaces the whole slot"
);
check(
  merged.todayCounts[2].taken === 1,
  "Today's newest revision returns for the live timers"
);
addLiveCounts(importer, merged.todayCounts);
check(importer.timers[2].taken === 1, "Today's rows reach the live timers");

// Recorded history is never overwritten by the import.
const keeper = createEngine(defaultOptions());
addHistoryDay(keeper, day22, [{ taken: 7, natural: 0, skipped: 0, postponed: 0 }, zero(), zero()]);
const kept = mergeBreakDays(
  keeper.week,
  [{ localDate: "2026-12-22", breakType: 0, taken: 2 }],
  today
);
check(
  kept.history.length === 1 && kept.history[0].counts[0].taken === 7,
  "Recorded history is not overwritten"
);

print(
  "PASS break history: rollover window, restart restore counters, week totals, strict validation, legacy break_days merge"
);

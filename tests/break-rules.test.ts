import { print } from "ziran";
import {
  activeBreak,
  createEngine,
  importOptions,
  defaultOptions,
  observeActivity,
  postponeBreak,
  setDay,
  setTimedMode,
  skipBreak,
  startBreak,
  takeBreak,
  validOptions
} from "../src/breaks/rules";

function check(condition: boolean, message: string): void {
  if (!condition) {
    throw message;
  }
}

const options = defaultOptions();
options.enabled = true;
options.timers[0].limit = 3;
options.timers[0].duration = 2;
options.timers[0].postpone = 5;
options.timers[1].limit = 600;
const engine = createEngine(options);
setDay(engine, 20261220);
let time = 0,
  sleep = 0;

function sample(idle = 0, delta = 1000, paused = false): void {
  time += delta;
  observeActivity(
    engine,
    { idleMs: idle, elapsedMs: time, awakeMs: time - sleep },
    paused
  );
}

sample();
sample();
sample();
check(activeBreak(engine) < 0, "Do not fire early");
sample();
check(
  activeBreak(engine) === 0 && engine.timers[0].state === "breaking",
  "Short break must fire after actual activity"
);
postponeBreak(engine, 0);
sample();
sample();
sample();
sample();
check(activeBreak(engine) < 0, "Postpone must hold");
sample();
check(activeBreak(engine) === 0, "Postponed break must return");
skipBreak(engine, 0);
sample(4000);
check(
  engine.timers[0].natural === 1 && engine.timers[0].active === 0,
  "Natural rest must reset activity"
);
sample(5000);
check(engine.timers[0].natural === 1, "A continuous idle period completes only once");
sample();
sample(4000);
check(engine.timers[0].natural === 2, "New activity arms a new natural rest");
sample();
sample();
const beforePause = engine.timers[0].active;
sample(0, 60000, true);
check(
  engine.timers[0].active === beforePause,
  "Practice pauses reminders without attributing its time"
);
const beforeStall = engine.timers[2].active;
sample(0, 3600000);
check(
  engine.timers[2].active - beforeStall === 1000,
  "A stall must not invent continuous input"
);
sleep += 3600000;
sample(0, 3600000);
check(
  engine.timers[0].active === 0 &&
    engine.timers[0].natural + engine.timers[0].taken >= 3,
  "Suspend is absence even if wake input resets OS idle"
);
startBreak(engine, 1);
sample(601000);
check(
  activeBreak(engine) < 0 && engine.timers[1].taken === 1,
  "Actual idle completes an explicit rest"
);
options.reading = true;
sample();
const beforeRead = engine.timers[2].active;
sample(2000);
check(
  engine.timers[2].active > beforeRead,
  "Explicit reading mode counts awake reading"
);
options.reading = false;
engine.mode = "quiet";
engine.timers[0].active = 999999;
sample();
check(activeBreak(engine) < 0, "Quiet mode suppresses due prompts");
engine.mode = "normal";
engine.options.timers[0].enabled = false;
engine.options.timers[1].enabled = false;
engine.options.timers[2].maxPrompts = 2;
engine.options.timers[2].limit = 1;
sample();
check(engine.timers[2].state === "prompting", "Daily limit begins with a prompt");
sample(0, 30000);
check(engine.timers[2].state === "breaking", "Repeated prompts begin the rest");
skipBreak(engine, 2);
sample();
check(activeBreak(engine) < 0, "Daily skip lasts the rest of this day");
setDay(engine, 20261221);
check(
  !engine.timers[2].skipped && engine.timers[2].active === 0,
  "New local day resets daily limit"
);
sample();
takeBreak(engine, 2);
check(engine.timers[2].taken === 1, "Explicit completion is recorded");
engine.options.enabled = false;
const disabled = engine.timers[2].active;
sample();
check(engine.timers[2].active === disabled, "Disabled reminders stay idle");
check(validOptions(defaultOptions()), "Defaults must validate");
const legacy: Record<string, string> = {
  breaks_enabled: "1",
  break_sounds_enabled: "1",
  break_block_mode: "2",
  break_micro_limit: "120",
  break_rest_show_skip: "0",
  break_reading_mode: "1"
};
const imported = importOptions((key) => legacy[key]);
check(
  imported !== undefined &&
    imported.enabled &&
    imported.sounds &&
    imported.block === 2 &&
    imported.timers[0].limit === 120 &&
    !imported.timers[1].showSkip &&
    imported.reading,
  "Preserve explicit legacy options, including unsupported requirements"
);
legacy.breaks_enabled = "broken";
check(
  importOptions((key) => legacy[key]) === undefined,
  "Do not coerce a damaged legacy toggle"
);
legacy.breaks_enabled = "1";
legacy.break_micro_limit = "";
check(
  importOptions((key) => legacy[key]) === undefined,
  "Do not coerce empty legacy intervals to zero"
);
check(
  importOptions(() => undefined)?.enabled === false,
  "New identities start disabled"
);
const countOptions = defaultOptions();
countOptions.microCounts = true;
const countEngine = createEngine(countOptions);
takeBreak(countEngine, 0, true);
check(
  countEngine.timers[2].active === 30000,
  "Count short rest toward daily activity only when explicitly requested"
);
countEngine.timers[0].active = 10000;
takeBreak(countEngine, 1);
check(
  Number(countEngine.timers[0].active) === 0,
  "A completed rest resets the short-break timer too"
);
const broken = defaultOptions();
broken.timers[0].limit = NaN;
check(!validOptions(broken) && !validOptions(null), "Reject damaged preferences");
const rolloverOptions = defaultOptions();
rolloverOptions.enabled = true;
rolloverOptions.reading = true;
const rollover = createEngine(rolloverOptions);
setDay(rollover, 20261220);
observeActivity(rollover, { idleMs: 0, elapsedMs: 1000, awakeMs: 1000 }, false);
observeActivity(rollover, { idleMs: 0, elapsedMs: 2000, awakeMs: 2000 }, false);
setDay(rollover, 20261221);
observeActivity(
  rollover,
  { idleMs: 300000, elapsedMs: 302000, awakeMs: 302000 },
  false
);
check(
  rollover.timers[2].active === 0 && !rollover.readingActive,
  "A new local day cannot inherit unsampled reading time from yesterday"
);
const modes = createEngine(defaultOptions());
modes.options.enabled = true;
modes.options.timers[0].limit = 1;
setTimedMode(modes, "quiet", { idleMs: 0, elapsedMs: 1000, awakeMs: 1000 }, 2000);
observeActivity(modes, { idleMs: 0, elapsedMs: 2000, awakeMs: 2000 }, false);
check(
  modes.timers[0].active === 1000 && activeBreak(modes) < 0,
  "Timed quiet counts actual activity without a due notice"
);
observeActivity(modes, { idleMs: 0, elapsedMs: 3000, awakeMs: 3000 }, false);
check(
  modes.mode === "normal" && modes.modeUntil === 0 && activeBreak(modes) === 0,
  "Quiet expires at its exact host-clock deadline and presents the due break"
);
skipBreak(modes, 0);
const modeActive = modes.timers[2].active;
setTimedMode(modes, "suspended", { idleMs: 0, elapsedMs: 4000, awakeMs: 4000 }, 2000);
observeActivity(modes, { idleMs: 0, elapsedMs: 5000, awakeMs: 5000 }, false);
check(
  modes.timers[2].active === modeActive && activeBreak(modes) < 0,
  "Timed suspension excludes actual input from activity"
);
observeActivity(modes, { idleMs: 0, elapsedMs: 6000, awakeMs: 6000 }, false);
check(
  modes.mode === "normal" && modes.timers[2].active === modeActive,
  "Suspension expiry excludes the final suspended interval"
);
observeActivity(modes, { idleMs: 0, elapsedMs: 7000, awakeMs: 7000 }, false);
check(
  modes.timers[2].active === modeActive + 1000,
  "Fresh activity counts after suspension expires"
);
setTimedMode(modes, "suspended", { idleMs: 0, elapsedMs: 8000, awakeMs: 8000 }, 2000);
observeActivity(modes, { idleMs: 0, elapsedMs: 60000, awakeMs: 9000 }, true);
check(
  modes.mode === "normal" && modes.timers[2].active === modeActive + 1000,
  "Suspend-inclusive deadline expires during sleep/Practice without inventing activity"
);
const modeSerial = modes.serial;
setTimedMode(modes, "quiet", { idleMs: 0, elapsedMs: 60000, awakeMs: 9000 }, 0);
check(
  modes.mode === "normal" && modes.serial === modeSerial,
  "Reject nonpositive temporary duration without changing policy"
);
print(
  "PASS break rules: due/postpone/skip, idle/suspend/stall, Practice, reading, prompts, daily rollover, preferences"
);

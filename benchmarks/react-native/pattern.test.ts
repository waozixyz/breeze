import assert from "node:assert/strict";
import { test } from "node:test";
import {
  breathAt,
  canStepBack,
  cyclePercent,
  phaseCountdown,
  soundForPhase,
  EXHALE,
  HOLD_IN,
  HOLD_OUT,
  INHALE,
  patternFor,
  patternTitle,
  START,
  step,
  tick,
  type Pattern
} from "./pattern.ts";

const custom: Pattern = [4, 4, 4, 4];

function schedule(pattern: Pattern, seconds: number): string {
  const starts = ["0:0"];
  let pace = START;
  for (let second = 1; second <= seconds; second++) {
    const next = tick(pace, pattern);
    if (next.phase !== pace.phase) {
      starts.push(`${second}:${next.phase}`);
    }
    pace = next;
  }
  return starts.join(" ");
}

test("each pattern enters its phases on time", () => {
  assert.equal(
    schedule(patternFor("box", custom), 32),
    "0:0 4:1 8:2 12:3 16:0 20:1 24:2 28:3 32:0"
  );
  assert.equal(schedule(patternFor("478", custom), 19), "0:0 4:1 11:2 19:0");
  assert.equal(schedule(patternFor("coherent", custom), 10), "0:0 5:2 10:0");
  assert.equal(schedule(patternFor("extended", custom), 10), "0:0 4:2 10:0");
});

test("skipping moves between phases without earning time", () => {
  const box = patternFor("box", custom);
  assert.deepEqual(step(START, box, -1), START);
  assert.equal(canStepBack(START), false);
  const held = step(tick(START, box), box, 1);
  assert.deepEqual(held, { phase: HOLD_IN, second: 0, cycle: 0, elapsed: 1 });
  const second = step(step(step(held, box, 1), box, 1), box, 1);
  assert.deepEqual(second, { phase: INHALE, second: 0, cycle: 1, elapsed: 1 });
  assert.equal(step(second, box, -1).phase, HOLD_OUT);
  assert.equal(step(second, box, -1).cycle, 0);
});

test("the disc grows, holds, shrinks and stays small", () => {
  const box = patternFor("box", custom);
  assert.equal(breathAt(INHALE, box, 1), 0.25);
  assert.equal(breathAt(HOLD_IN, box, 1), 1);
  assert.equal(breathAt(EXHALE, box, 1), 0.75);
  assert.equal(breathAt(HOLD_OUT, box, 1), 0);
});

test("titles drop the empty last hold", () => {
  assert.equal(patternTitle(patternFor("478", custom)), "4-7-8");
  assert.equal(patternTitle(patternFor("box", custom)), "4-4-4-4");
});

test("countdown and cycle progress follow skipped holds and reset at the wrap", () => {
  const pattern = patternFor("coherent", custom);
  let pace = START;
  for (let second = 0; second <= 10; second++) {
    assert.equal(cyclePercent(pace, pattern), (second % 10) * 10);
    assert.equal(phaseCountdown(pace, pattern), 5 - (second % 5));
    pace = tick(pace, pattern);
  }
});

test("fixed presets retain identity across renders and custom edits take effect", () => {
  const edited: Pattern = [3, 0, 7, 0];
  assert.equal(patternFor("box", custom), patternFor("box", edited));
  assert.equal(patternFor("custom", edited), edited);
});

test("the sound host follows Practice's optional hold cues", () => {
  assert.equal(soundForPhase(INHALE, false), "inhale");
  assert.equal(soundForPhase(EXHALE, true), "exhale");
  for (const phase of [HOLD_IN, HOLD_OUT] as const) {
    assert.equal(soundForPhase(phase, false), undefined);
    assert.equal(soundForPhase(phase, true), "hold");
  }
});

// The breathing pattern's clock, apart from the screen so the schedule can be
// checked without sound or UI. The math is a thin typed adapter to the
// production phases in the practice repository, so this comparison exercises
// the same code the shipped app runs instead of a copy. Formatting that the
// production views keep locally stays here.
import {
  canStepBack as productionCanStepBack,
  clampPatternPart,
  phaseCue,
  cueInhale,
  cueExhale,
  cueHold,
  patternBreathSize,
  patternMaxSeconds,
  patternParts,
  patternPartMinimum,
  patternPaceStart,
  patternPhaseCountdown,
  patternRingValue,
  patternTick,
  phaseExhale,
  phaseHoldIn,
  phaseHoldOut,
  phaseInhale,
  presetBox,
  presetCoherent,
  presetExtendedExhale,
  preset478,
  stepPhase
} from "../../../practice/runners/pattern-phases.ts";

export type Phase = 0 | 1 | 2 | 3;

export const INHALE = phaseInhale;
export const HOLD_IN = phaseHoldIn;
export const EXHALE = phaseExhale;
export const HOLD_OUT = phaseHoldOut;
export const PHASES: readonly Phase[] = [INHALE, HOLD_IN, EXHALE, HOLD_OUT];

/** Seconds of inhale, hold, exhale and hold. */
export type Pattern = readonly [number, number, number, number];

export type Preset = "box" | "478" | "coherent" | "extended" | "custom";

export const PRESETS: readonly Preset[] = [
  "box",
  "478",
  "coherent",
  "extended",
  "custom"
];

export function soundForPhase(phase: Phase, holdTone: boolean) {
  const cue = phaseCue(phase, holdTone);
  if (cue === cueInhale) return "inhale";
  if (cue === cueExhale) return "exhale";
  if (cue === cueHold) return "hold";
  return undefined;
}

export const MAX_SECONDS = patternMaxSeconds;

const PRESET_IDS: Record<Exclude<Preset, "custom">, number> = {
  box: presetBox,
  "478": preset478,
  coherent: presetCoherent,
  extended: presetExtendedExhale
};

// The animation effect depends on tuple identity. Keep fixed presets stable
// across timer renders so an unrelated render cannot restart a breath.
const fixed: Partial<Record<Preset, Pattern>> = {};

export function patternFor(preset: Preset, custom: Pattern): Pattern {
  if (preset === "custom") {
    return custom;
  }
  const cached = fixed[preset];
  if (cached) return cached;
  const parts = patternParts(PRESET_IDS[preset], []);
  const pattern: Pattern = [parts[0], parts[1], parts[2], parts[3]];
  fixed[preset] = pattern;
  return pattern;
}

/** A breath needs an inhale and an exhale. Holds may stay empty. */
export function minimumSeconds(phase: Phase): number {
  return patternPartMinimum(phase);
}

export function clampSeconds(phase: Phase, seconds: number): number {
  return clampPatternPart(phase, Math.floor(seconds));
}

/** "4-7-8": the pattern without its trailing empty hold. The production
 * ratio title reads saved ratios instead, so the comparison keeps this
 * formatting local. */
export function patternTitle(pattern: Pattern): string {
  const parts = pattern[HOLD_OUT] === 0 ? pattern.slice(0, HOLD_OUT) : pattern;
  return parts.join("-");
}

export interface Pace {
  phase: Phase;
  /** Whole seconds spent in the current phase. */
  second: number;
  cycle: number;
  /** Whole seconds practised. Skipping a phase earns none. */
  elapsed: number;
}

const productionStart = patternPaceStart();
export const START: Pace = {
  phase: productionStart.phase as Phase,
  second: productionStart.phaseSecond,
  cycle: productionStart.cycle,
  elapsed: productionStart.elapsedSeconds
};

/** Move to the next or previous phase, passing over the empty ones. */
export function step(pace: Pace, pattern: Pattern, direction: 1 | -1): Pace {
  const next = stepPhase(pace.phase, pace.cycle, [...pattern], direction);
  return { ...pace, phase: next.phase as Phase, cycle: next.cycle, second: 0 };
}

function productionPace(pace: Pace) {
  return {
    phase: pace.phase,
    cycle: pace.cycle,
    phaseSecond: pace.second,
    elapsedSeconds: pace.elapsed
  };
}

export function phaseCountdown(pace: Pace, pattern: Pattern): number {
  return patternPhaseCountdown(pace.second, pattern[pace.phase]);
}

export function cyclePercent(pace: Pace, pattern: Pattern): number {
  return patternRingValue(productionPace(pace), 0, [...pattern]);
}

/** One second passes. */
export function tick(pace: Pace, pattern: Pattern): Pace {
  const next = productionPace(pace);
  patternTick(next, [...pattern], 0, false);
  return {
    phase: next.phase as Phase,
    second: next.phaseSecond,
    cycle: next.cycle,
    elapsed: next.elapsedSeconds
  };
}

export function canStepBack(pace: Pace): boolean {
  return productionCanStepBack(productionPace(pace));
}

/** The disc's size when a phase has run for SECONDS: 0 is empty, 1 is full.
 * A zero-length inhale or exhale is already done; the production progress
 * helper would read it as no progress, so the comparison keeps its own
 * reading here. */
export function breathAt(phase: Phase, pattern: Pattern, seconds: number): number {
  if (pattern[phase] <= 0 && (phase === INHALE || phase === EXHALE)) {
    return phase === EXHALE ? 0 : 1;
  }
  return patternBreathSize(phase, seconds, 0, pattern[phase]);
}

export function clockText(seconds: number): string {
  const rest = String(seconds % 60).padStart(2, "0");
  return `${Math.floor(seconds / 60)}:${rest}`;
}

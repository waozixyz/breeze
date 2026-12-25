// The breathing patterns and their clock, apart from the screen so the
// schedule can be checked without sound or UI.

export type Phase = 0 | 1 | 2 | 3;

export const INHALE = 0;
export const HOLD_IN = 1;
export const EXHALE = 2;
export const HOLD_OUT = 3;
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

export const MAX_SECONDS = 60;

const FIXED: Record<Exclude<Preset, "custom">, Pattern> = {
  box: [4, 4, 4, 4],
  "478": [4, 7, 8, 0],
  coherent: [5, 0, 5, 0],
  extended: [4, 0, 6, 0]
};

export function patternFor(preset: Preset, custom: Pattern): Pattern {
  return preset === "custom" ? custom : FIXED[preset];
}

/** A breath needs an inhale and an exhale. Holds may stay empty. */
export function minimumSeconds(phase: Phase): number {
  return phase === INHALE || phase === EXHALE ? 1 : 0;
}

export function clampSeconds(phase: Phase, seconds: number): number {
  return Math.min(MAX_SECONDS, Math.max(minimumSeconds(phase), Math.floor(seconds)));
}

/** "4-7-8": the pattern without its trailing empty hold. */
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

export const START: Pace = { phase: INHALE, second: 0, cycle: 0, elapsed: 0 };

/** Move to the next or previous phase, passing over the empty ones. */
export function step(pace: Pace, pattern: Pattern, direction: 1 | -1): Pace {
  for (let distance = 1; distance <= 4; distance++) {
    const index = pace.phase + distance * direction;
    const phase = ((index + 4) % 4) as Phase;
    if (pattern[phase] <= 0) {
      continue;
    }
    if (index < 0 && pace.cycle === 0) {
      return { ...pace, second: 0 };
    }
    const cycle = pace.cycle + (index >= 4 ? 1 : index < 0 ? -1 : 0);
    return { ...pace, phase, cycle, second: 0 };
  }
  return { ...pace, second: 0 };
}

/** One second passes. */
export function tick(pace: Pace, pattern: Pattern): Pace {
  const next = { ...pace, second: pace.second + 1, elapsed: pace.elapsed + 1 };
  return next.second >= pattern[pace.phase] ? step(next, pattern, 1) : next;
}

export function canStepBack(pace: Pace): boolean {
  return pace.cycle > 0 || pace.phase !== INHALE || pace.second > 0;
}

/** The disc's size when a phase has run for SECONDS: 0 is empty, 1 is full. */
export function breathAt(phase: Phase, pattern: Pattern, seconds: number): number {
  const progress = pattern[phase] > 0 ? Math.min(1, seconds / pattern[phase]) : 1;
  switch (phase) {
    case INHALE:
      return progress;
    case HOLD_IN:
      return 1;
    case EXHALE:
      return 1 - progress;
    default:
      return 0;
  }
}

export function clockText(seconds: number): string {
  const rest = String(seconds % 60).padStart(2, "0");
  return `${Math.floor(seconds / 60)}:${rest}`;
}

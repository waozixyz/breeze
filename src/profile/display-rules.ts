// The device decisions behind the display controls of 2.1.62, kept free of
// services and views so account import and the controls use the same rules.

import type { Design } from "./theme";

/** 0 system, 1 portrait, 2 landscape, 3 sensor. */
export function clampOrientation(value: unknown): number {
  return typeof value === "number" &&
    value >= 0 &&
    value <= 3 &&
    Math.floor(value) === value
    ? value
    : 0;
}

export function orientationCount(desktop: boolean): number {
  return desktop ? 3 : 4;
}

export function orientationSwaps(
  width: number,
  height: number,
  mode: number,
): boolean {
  if (width <= 0 || height <= 0) return false;
  return (mode === 1 && width > height) || (mode === 2 && height > width);
}

function legacyOrientation(raw: string | undefined): number {
  const number = Number(raw);
  return raw?.trim() && Number.isInteger(number) ? clampOrientation(number) : 0;
}

/**
 * Takes over the old settings once. Launcher loading runs again after account
 * changes, so setting the same values must be a harmless no-op.
 */
export function importLegacyDisplay(
  screen: { value: Design },
  orientation: string | undefined,
  fullscreen: string | undefined,
): boolean {
  const mode = legacyOrientation(orientation);
  const full = fullscreen === "1";
  if (screen.value.orientation === mode && screen.value.fullscreen === full) {
    return false;
  }
  screen.value = { ...screen.value, orientation: mode, fullscreen: full };
  return true;
}

/**
 * The computer key contract: F11 turns the saved fullscreen state over and
 * Escape leaves it. Web keeps its browser-controlled F11 and is never enabled.
 */
export function displayKeyDecision(
  key: string,
  supported: boolean,
  fullscreen: boolean,
): "toggle" | "exit" | undefined {
  if (!supported) return undefined;
  if (key === "F11") return "toggle";
  return key === "Escape" && fullscreen ? "exit" : undefined;
}

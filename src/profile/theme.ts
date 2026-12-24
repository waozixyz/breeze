import { signal } from "ziran";
import { isObject } from "ziran/json/json";
import {
  contrastRatio,
  mixColor,
  normalizeColor
} from "ziran/mui/colors";
import { createTheme, type Theme } from "ziran/mui/theme";
import { themeColors, themeNames, type ThemeColors } from "./themes";

export interface Design {
  color: string;
  theme: string;
  radius: number;
  density: "compact" | "standard" | "comfortable";
  orientation: number;
  fullscreen: boolean;
}

export const defaults: Design = {
  color: "",
  theme: "",
  radius: 6,
  density: "standard",
  orientation: 0,
  fullscreen: false
};
export const design = signal(defaults);
export const hex = signal("");
// The resolved mode of the last breezeTheme call, for views that paint
// palette previews before the shell theme reaches them.
export const nightMode = signal(false);

function savedOrientation(value: unknown): number {
  return typeof value === "number" &&
    value >= 0 &&
    value <= 3 &&
    Math.floor(value) === value
    ? value
    : defaults.orientation;
}

export function restoreDesign(saved: unknown) {
  const data = isObject(saved) ? saved : defaults;
  const color = typeof data.color === "string" ? normalizeColor(data.color) : "";
  const theme = data.theme;
  const radius = data.radius;
  const density = data.density;
  design.value = {
    color,
    theme:
      typeof theme === "string" && themeNames.includes(theme) ? theme : "",
    radius:
      typeof radius === "number" &&
      radius >= 0 &&
      radius <= 24 &&
      Math.floor(radius) === radius
        ? radius
        : defaults.radius,
    density:
      density === "compact"
        ? "compact"
        : density === "comfortable"
          ? "comfortable"
          : "standard",
    orientation: savedOrientation(data.orientation),
    fullscreen: data.fullscreen === true
  };
  hex.value = color;
}

// mixColor takes opaque hex values. Material's contrastText may return
// translucent black and uses a 3:1 threshold, too low for normal text.
function foregroundOn(surface: string): string {
  return contrastRatio("#ffffff", surface) >= 4.5 ? "#ffffff" : "#000000";
}

function readable(color: string, background: string, surface = background): string {
  const target = foregroundOn(background);
  for (let step = 0; step < 20; step++) {
    const shade = mixColor(color, target, step / 20);
    if (contrastRatio(shade, background) >= 4.5 && contrastRatio(shade, surface) >= 4.5) {
      return shade;
    }
  }
  return target;
}

// One old palette becomes the Material variables the shell paints with.
export function paletteStyle(colors: ThemeColors): string {
  const { background, surface } = colors;
  const text = readable(colors.text, background, surface);
  // Move away from the card toward white in light presets and black in dark ones.
  const field = mixColor(background, foregroundOn(background) === "#ffffff" ? "#000000" : "#ffffff", 0.8);
  const secondary = readable(mixColor(text, background, 0.35), background, surface);
  return (
    "--mui-background:" + colors.background +
    ";--mui-surface:" + colors.surface +
    ";--mui-surface-container:" + mixColor(colors.surface, colors.background, 0.5) +
    ";--mui-surface-raised:" + colors.surface +
    // The system theme pins independent input colors. Replace the pair together
    // when a preset replaces the surface, including fields inside dialogs.
    ";--mui-field:" + field +
    ";--mui-field-text:" + text +
    ";--mui-placeholder:" + secondary +
    ";--mui-text:" + text +
    ";--mui-text-secondary:" + secondary +
    ";--mui-text-disabled:" + mixColor(text, colors.background, 0.55) +
    ";--mui-divider:" + mixColor(text, colors.background, 0.8) +
    ";--mui-outline:" + mixColor(text, colors.background, 0.6) +
    ";--mui-hover:" + mixColor(colors.surface, text, 0.07) +
    ";--mui-selected:" + mixColor(colors.surface, colors.button, 0.14) +
    ";--mui-pressed:" + mixColor(colors.surface, text, 0.14) +
    ";--mui-disabled:" + mixColor(colors.surface, text, 0.11) +
    ";--mui-on-disabled:" + mixColor(text, colors.background, 0.5) +
    ";--mui-primary-container:" + colors.circle +
    ";--mui-primary-on-container:" + foregroundOn(colors.circle) +
    ";--mui-primary-contrast:" + foregroundOn(colors.button) +
    ";--mui-primary-ink:" + readable(colors.link, background, surface) +
    ";"
  );
}

// The old app numbered its themes 0 to 12 and kept a theme only when the
// user, not the device, had chosen it. Returns whether the design changed.
export function importLegacyTheme(
  theme: string | undefined,
  source: string | undefined
): boolean {
  const number = Number(theme);
  if (source !== "0" || !theme?.trim() || !Number.isInteger(number) ||
      number < 0 || number >= themeNames.length) {
    return false;
  }
  const name = themeNames[number];
  if (design.value.theme === name) {
    return false;
  }
  design.value = { ...design.value, theme: name, color: "" };
  hex.value = "";
  return true;
}

export function designSpacing() {
  const density = design.value.density;
  return density === "compact" ? 5 : density === "comfortable" ? 11 : 8;
}

let previousSurface = "";
let previousNight = false;
let previousBase: Theme | undefined;
let previousDesign: Design | undefined;
let resolved: Theme | undefined;

// The shell and its embedded roots all use Entity's shared controller.
// Preserve platform colors, typography and accessibility. A custom design uses
// Material painting so native widgets cannot override its chosen palette.
export function breezeTheme(base: Theme, night: boolean, surface: string): Theme {
  const current = design.value;
  if (resolved && base === previousBase && current === previousDesign &&
      night === previousNight && surface === previousSurface) {
    return resolved;
  }
  nightMode.value = night;
  const { color, theme: themeName, radius, density } = current;
  previousBase = base;
  previousNight = night;
  previousSurface = surface;
  previousDesign = current;
  // System high contrast wins over a ready-made palette.
  const palette =
    base.className.includes("mui-high-contrast")
      ? undefined
      : themeColors(themeName, night);
  // Practice uses Entity's system/profile theme directly. Keep that exact
  // default across the shell and every embedded app until a design is chosen.
  if (!color && !palette && radius === defaults.radius && density === defaults.density) {
    resolved = {
      ...base,
      className:
        base.className +
        (base.className.includes("mui-platform-android") ? " breeze-touch" : "")
    };
    return resolved;
  }
  const theme = createTheme({
    mode: night ? "dark" : "light",
    palette: color || palette ? { primary: color || palette!.button } : undefined,
    density,
    spacing: designSpacing(),
    radius,
    buttonRadius: radius
  })!;
  // The gallery applies the same radius to every surface. MUI normally
  // scales card and dialog corners relative to the field radius.
  const corners =
    "--mui-radius-card:" + radius + "px;--mui-radius-dialog:" + radius + "px;";
  const foreground = color
    ? "--mui-primary-ink:" + readable(color, surface) +
      ";--mui-primary-contrast:" + foregroundOn(color) + ";"
    : palette
      ? paletteStyle(palette)
      : "";
  resolved = {
    className:
      theme.className +
      (color ? " breeze-custom-accent" : palette ? " breeze-theme" : "") +
      (base.className.includes("mui-high-contrast") ? " mui-high-contrast" : "") +
      (base.className.includes("mui-reduced-motion") ? " mui-reduced-motion" : "") +
      (base.className.includes("mui-platform-android") ? " breeze-touch" : ""),
    style: base.style + theme.style + corners + foreground,
    spacing: theme.spacing
  };
  return resolved;
}

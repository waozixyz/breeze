import { signal } from "ziran";
import { isObject } from "ziran/json/json";
import {
  contrastRatio,
  contrastText,
  mixColor,
  normalizeColor
} from "ziran/mui/colors";
import { createTheme, type Theme } from "ziran/mui/theme";

export interface Design {
  color: string;
  radius: number;
  density: "compact" | "standard" | "comfortable";
}

export const defaults: Design = { color: "", radius: 6, density: "standard" };
export const design = signal(defaults);
export const hex = signal("");

export function restoreDesign(saved: unknown) {
  const data = isObject(saved) ? saved : defaults;
  const color = typeof data.color === "string" ? normalizeColor(data.color) : "";
  const radius = data.radius;
  const density = data.density;
  design.value = {
    color,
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
          : "standard"
  };
  hex.value = color;
}

// Keep the chosen fill exact. Icons and unfilled actions need a readable
// shade of that same color, even for white on a light surface or black on dark.
function ink(color: string, surface: string) {
  const target = contrastText(surface);
  for (let step = 0; step < 20; step++) {
    const shade = mixColor(color, target, step / 20);
    if (contrastRatio(shade, surface) >= 4.5) {
      return shade;
    }
  }
  return target;
}

let previousBase: Theme | undefined;
let previousDesign: Design | undefined;
let resolved: Theme | undefined;

// The shell and its embedded roots all use Entity's shared controller.
// Preserve platform colors, typography and accessibility. A custom design uses
// Material painting so native widgets cannot override its chosen palette.
export function breezeTheme(base: Theme, night: boolean, surface: string): Theme {
  const current = design.value;
  if (resolved && base === previousBase && current === previousDesign) {
    return resolved;
  }
  const { color, radius, density } = current;
  previousBase = base;
  previousDesign = current;
  // Practice uses Entity's system/profile theme directly. Keep that exact
  // default across the shell and every embedded app until a design is chosen.
  if (!color && radius === defaults.radius && density === defaults.density) {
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
    palette: color ? { primary: color } : undefined,
    density,
    spacing: density === "compact" ? 5 : density === "comfortable" ? 11 : 8,
    radius,
    buttonRadius: radius
  })!;
  // The gallery applies the same radius to every surface. MUI normally
  // scales card and dialog corners relative to the field radius.
  const corners =
    "--mui-radius-card:" + radius + "px;--mui-radius-dialog:" + radius + "px;";
  const foreground = color ? "--mui-primary-ink:" + ink(color, surface) + ";" : "";
  resolved = {
    className:
      theme.className +
      (color ? " breeze-custom-accent" : "") +
      (base.className.includes("mui-high-contrast") ? " mui-high-contrast" : "") +
      (base.className.includes("mui-reduced-motion") ? " mui-reduced-motion" : "") +
      (base.className.includes("mui-platform-android") ? " breeze-touch" : ""),
    style: base.style + theme.style + corners + foreground,
    spacing: theme.spacing
  };
  return resolved;
}

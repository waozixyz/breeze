import { print } from "ziran";
import { contrastRatio } from "ziran/mui/colors";
import {
  breezeTheme,
  defaults,
  design,
  hex,
  importLegacyTheme,
  paletteStyle,
  restoreDesign
} from "../src/profile/theme";
import { themeColors, themeNames } from "../src/profile/themes";

function check(condition: boolean, message: string): void {
  if (!condition) {
    throw message;
  }
}

function value(style: string, property: string) {
  const marker = "--mui-" + property + ":";
  const start = style.lastIndexOf(marker) + marker.length;
  check(start >= marker.length, "Missing " + property);
  const color = style.slice(start, style.indexOf(";", start));
  check(/^#[0-9a-f]{6}$/.test(color), property + " has a valid color: " + color);
  return color;
}

// The ported palette keeps its exact old colours in both modes.
const sky = themeColors("sky", false);
check(sky !== undefined, "Sky exists in the light catalog");
check(sky!.background === "#e2eefc", "Sky light background");
check(sky!.circle === "#7eb7e6", "Sky light circle");
check(themeColors("sky", true)!.background === "#182838", "Sky dark background");

for (const name of themeNames) {
  const light = themeColors(name, false);
  const dark = themeColors(name, true);
  check(light !== undefined && dark !== undefined, name + " resolves in both modes");
  for (const colors of [light!, dark!]) {
    check(/^#[0-9a-f]{6}$/.test(colors.background), name + " background is a colour");
    const css = paletteStyle(colors);
    for (const role of ["text", "text-secondary", "primary-ink"]) {
      for (const surface of [colors.background, colors.surface]) {
        check(contrastRatio(value(css, role), surface) >= 4.5, name + " " + role + " on " + surface);
      }
    }
    for (const panel of [colors.surface, colors.background]) {
      check(contrastRatio(value(css, "field"), panel) >= 1.07, name + " distinct field on " + panel);
    }
    check(value(css, "field-text") === value(css, "text"), name + " input follows preset text");
    for (const role of ["field-text", "placeholder", "primary-ink"]) {
      check(contrastRatio(value(css, role), value(css, "field")) >= 4.5, name + " field " + role);
    }
    check(contrastRatio(value(css, "primary-on-container"), colors.circle) >= 4.5, name + " circle");
    check(contrastRatio(value(css, "primary-contrast"), colors.button) >= 4.5, name + " button");
  }
}
check(themeNames.length === 13, "The catalog keeps the old thirteen themes");
check(themeColors("bogus", false) === undefined, "Unknown names resolve to nothing");

// A saved theme survives only when it names a real palette.
design.value = { ...defaults };
restoreDesign({});
check(design.value.theme === "", "A missing theme stays empty");
restoreDesign({ theme: "mint" });
check(design.value.theme === "mint", "A known theme is kept");
restoreDesign({ theme: "bogus" });
check(design.value.theme === "", "An unknown theme is dropped");

// The old app numbered its themes and kept a choice only for app-chosen ones.
const accent: string = "#123456";
design.value = { ...defaults, color: accent };
hex.value = accent;
check(importLegacyTheme("4", "0") === true, "An app-chosen number imports");
check(design.value.theme === "lavender", "Number four is lavender");
check(design.value.color === "" && hex.value === "", "The import clears the accent");
check(importLegacyTheme("4", "1") === false, "A system choice never imports");
check(importLegacyTheme("99", "0") === false, "An out-of-range number never imports");
const again: boolean = importLegacyTheme("4", "0");
check(again === false, "The same theme does not import twice");
check(importLegacyTheme(undefined, "0") === false, "A missing number never imports");

// The palette overrides the Material variables the shell paints with.
const style = paletteStyle(themeColors("sky", false)!);
check(style.includes("--mui-background:#e2eefc;"), "The palette styles the background");
check(style.includes("--mui-primary-container:#7eb7e6;"), "The palette styles the container");

const system = { className: "mui-platform-android", style: "--mui-text:#111111;--mui-field:#ffffff;--mui-field-text:#111111;--mui-placeholder:#666666;", spacing: 8 };
restoreDesign({});
check(breezeTheme(system, false, "#ffffff").style === system.style, "system colors preserved");
restoreDesign({ theme: "sky" });
for (const dark of [false, true, false]) {
  const result = breezeTheme(system, dark, "#ffffff");
  check(value(result.style, "background") === themeColors("sky", dark)!.background, "mode changed");
  check(result.className.includes("breeze-touch"), "touch styling retained");
}
for (const preset of ["cherry", "mint", "cherry"]) {
  restoreDesign({ theme: preset });
  for (const dark of [false, true]) {
    const style = breezeTheme(system, dark, "#ffffff").style;
    check(value(style, "field") === value(paletteStyle(themeColors(preset, dark)!), "field"), preset + " replaces system fill");
    check(value(style, "field-text") === value(style, "text"), preset + " replaces system ink");
  }
}
const high = { ...system, className: "mui-high-contrast" };
check(breezeTheme(high, true, "#000000").style === high.style, "high contrast wins");
restoreDesign({ color: "#ffffff" });
for (const surface of ["#ffffff", "#000000"]) {
  const ink = value(breezeTheme(system, false, surface).style, "primary-ink");
  check(contrastRatio(ink, surface) >= 4.5, "accent on changed surface");
}
print("PASS 13 palettes, readable text, input fields, placeholders and actions, system colors and mode changes");

import { print } from "ziran";
import {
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
    check(colors.text !== colors.background, name + " text differs from background");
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

print("themes.test.ts done");

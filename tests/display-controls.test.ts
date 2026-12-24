// The saved decisions of 2.1.62 stay compatible without starting a host.

import { print } from "ziran";
import {
  clampOrientation,
  displayKeyDecision,
  importLegacyDisplay,
  orientationCount,
  orientationSwaps,
} from "../src/profile/display-rules";
import { defaults, design, restoreDesign } from "../src/profile/theme";

function check(ok: boolean, what: string): void {
  if (!ok) throw new Error(what);
}

check(clampOrientation(-1) === 0, "too low stays system");
check(clampOrientation(0.5) === 0, "a fraction stays system");
check(clampOrientation("1") === 0, "a string stays system");
for (let mode = 0; mode <= 3; mode++) {
  check(clampOrientation(mode) === mode, "mode " + mode + " is kept");
}
check(orientationCount(true) === 3, "computers have no sensor");
check(orientationCount(false) === 4, "Android and web have a sensor");

for (let width = 1; width <= 4; width++) {
  for (let height = 1; height <= 4; height++) {
    check(
      orientationSwaps(width, height, 1) === width > height,
      "portrait swaps a wide window",
    );
    check(
      orientationSwaps(width, height, 2) === height > width,
      "landscape swaps a tall window",
    );
    check(!orientationSwaps(width, height, 0), "system never swaps");
    check(!orientationSwaps(width, height, 3), "sensor never swaps");
  }
}

const screen = { value: { ...defaults } };
check(importLegacyDisplay(screen, "2", "1"), "old landscape and fullscreen");
check(
  screen.value.orientation === 2 && screen.value.fullscreen === true,
  "the old values are kept",
);
check(importLegacyDisplay(screen, "2", "1") === false, "import is idempotent");
check(importLegacyDisplay(screen, "3", "0"), "sensor imports");
check(
  screen.value.orientation === 3 && screen.value.fullscreen === false,
  "fullscreen off is explicit",
);
for (const raw of [undefined, "", "bogus", "4", "1.5"]) {
  screen.value = { ...screen.value, orientation: 2 };
  check(importLegacyDisplay(screen, raw, "0"), "a damaged mode resets");
  check(screen.value.orientation === 0, "the reset is system");
}

check(
  !displayKeyDecision("F11", false, false),
  "web F11 stays with the browser",
);
check(
  displayKeyDecision("F11", true, false) === "toggle",
  "computer F11 toggles",
);
check(
  displayKeyDecision("Escape", true, true) === "exit",
  "computer Escape leaves fullscreen",
);
check(
  !displayKeyDecision("Escape", true, false),
  "Escape does not consume a normal page",
);

restoreDesign({ orientation: 2, fullscreen: true });
check(
  design.value.orientation === 2 && design.value.fullscreen === true,
  "a new save keeps display settings",
);
restoreDesign({});
check(
  design.value.orientation === 0 && design.value.fullscreen === false,
  "older saves keep defaults",
);

print("PASS display rules, old import, desktop keys and saved compatibility");

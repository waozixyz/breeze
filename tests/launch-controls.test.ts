// The launch ids of 2.1.62 route to Practice keys; history relaunches and
// unknown ids stay silent.

import { print } from "ziran";
import { homeKey, launchKey, legacyShortcuts } from "../src/launch/keys";

function check(ok: boolean, what: string) {
  if (!ok) throw new Error(what);
}

export function main() {
  check(legacyShortcuts.length === 4, "the old shortcuts");
  check(launchKey("0", "") === "whm", "wim hof");
  check(launchKey("1", "") === "meditation", "meditation");
  check(launchKey("2", "") === "sunsalutation", "sun salutation");
  check(launchKey("3", "") === "patterns", "patterns");
  check(launchKey("4", "") === "", "unknown practice");
  check(launchKey("bogus", "") === "", "damaged extra");
  check(launchKey("", "practice-start-taichi") === "", "no launch stays silent");
  check(launchKey("", "") === "", "no launch without a home card");
  check(launchKey("bogus", "practice-start-taichi") === "", "damaged extra with home");
  check(launchKey(" ", "") === "", "whitespace must not start breathing");
  check(launchKey("01", "") === "", "noncanonical shortcut");
  check(launchKey("1.5", "") === "", "not an integer");
  check(
    launchKey("-1", "practice-start-workout-short") === "workout-short",
    "last practice"
  );
  check(launchKey("-1", "") === "", "no home card yet");
  check(homeKey("practice-start-whm") === "whm", "home key");
  check(homeKey("whm") === "", "not a start id");
  print("PASS launch controls ids, last practice and history silence");
}

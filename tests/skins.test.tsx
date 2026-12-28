// Observe the production shell. Use phone input for taps and system Back.
import { bounds, readData, viewport, writeData } from "ziran";
import { documents } from "ziran/storage/documents";
import { saveLocalStyle } from "waozi/entity/profile/local-style.ts";
import { profile } from "waozi/entity/profile/state.ts";
import { design, nightMode } from "../src/profile/theme";
import { themeNames } from "../src/profile/themes";
import { accountKey, updateDesign } from "../src/navigation/launcher-state";
import { practiceRunning, practiceStartId } from "waozi/practice/embedded";
import { practiceSettingsScope } from "waozi/practice/legacy";
import { App } from "../app";

const store = documents("breeze");
if (store.read("skin-test").text !== "guest") throw "Run tests/check-skins-android.py";
const ids = [
  "breeze-bottom-nav", "practice-home-carousel", "practice-start-whm", "practice-start-patterns",
  "skin-chest", "skin-shop", "skin-claim", "skin-dialog-close", "skin-done",
  "skin-preview", "skin-pause",
  "practice-start-meditation", "practice-start-astral_projection",
  "practice-meditation-circle", "practice-meditation-exit", "practice-meditation-exit-discard",
  "skin_looks", "skin_timer", "skin_background", "skin-tile-0", "skin-tile-1", "skin-tile-2", "skin-tile-5",
  "skin-filter-0", "skin-filter-1", "skin-product", "skin-payment-balance",
  "skin-balance", "skin-wallet", "skin-wallet-back", "skin-pack-0", "skin-tab-2",
  "skin-background-0", "skin-background-1", "skin-background-2", "skin-background-3",
  "skin-position-0", "skin-position-1", "skin-position-2",
  "skin-style-0", "skin-style-1", "skin-style-2", "skin-style-3",
  "skin-palette-0", "skin-palette-1", "skin-palette-7", "skin-tile-3", "skin-tile-4",
  "skin-mode", "skin-custom-color", "skin-dialog", "sun-guide",
  "practice-kinds-tab-1", "practice-kinds-tab-2", "practice-kinds-tab-3", "practice-kinds-tab-4",
  "practice-start-sunsalutation", "practice-salutation-stage", "practice-salutation-pause",
  "practice-salutation-skins", "practice-salutation-exit", "practice-salutation-exit-discard",
  "custom-sun_character-0", "custom-sun_character-1", "custom-sun_character-model-0", "custom-sun_character-model-1",
  "practice-start-taichi", "practice-taichi-item-0", "practice-taichi-figure", "practice-taichi-pause",
  "practice-taichi-exit-exit", "practice-taichi-skins", "practice-workout-skins",
  "custom-taichi_character-0", "custom-taichi_character-1", "custom-taichi_character-model-0", "custom-taichi_character-model-1",
  "custom-workout_character-0", "custom-workout_character-1", "custom-workout_character-model-0", "custom-workout_character-model-1",
  "practice-start-workout", "practice-start-workout-short", "practice-start-workout-custom",
  "workout-time", "workout-figure", "workout-pause", "workout-skip", "workout-discard", "workout-new",
  "workout-builder", "workout-picker-next", "workout-character-0", "workout-character-1", "workout-recovery",
  "skin-apply", "skin-cancel", "skin-confirm",
  "practice-whm-circle", "practice-whm-exit", "practice-whm-exit-discard",
  "practice-patterns-circle", "practice-patterns-exit", "practice-patterns-exit-discard"
];
// Only the offline Moto fixture gets a week of earned Stars. Clear the
// marker before buying so restart checks read the real persisted wallet.
let week = store.read("skin-week").text === "1";
let requested = "";
let last = "";
let next = 0;
function observe(time: number) {
  if (time < next) return true;
  next = time + 200;
  const scope = practiceSettingsScope();
  if (week && accountKey() === "local-guest" && scope !== undefined) {
    week = false;
    store.write("skin-week", "0");
    const wallet = { claims: 7, lastDay: 20261207, unlocked: [], activity: [] };
    writeData("practice", JSON.stringify([scope, "breathing_stars_v1"]), "v:" + JSON.stringify(wallet));
  }
  if (accountKey() === "local-guest" && scope !== undefined) {
    const request = store.read("skin-theme").text;
    if (request && request !== requested) {
      const [mode, name] = request.split("/");
      if ((mode !== "light" && mode !== "dark") || (name !== "default" && !themeNames.includes(name)))
        throw "Unknown Breeze test theme";
      requested = request;
      updateDesign({ ...design.value, color: "", theme: name === "default" ? "" : name });
      saveLocalStyle(profile.value.owner_id, profile.value, "mode", mode === "dark" ? 2 : 1);
      return true;
    }
  }
  const visible: Record<string, { x: number; y: number; width: number; height: number }> = {};
  for (const id of ids) {
    const box = bounds(id);
    if (box && box.width > 0 && box.height > 0) visible[id] = box;
  }
  const state = JSON.stringify({
    theme: (nightMode.value ? "dark/" : "light/") + (design.value.theme || "default"),
    themes: themeNames,
    visible, width: viewport().width, height: viewport().height,
    guest: accountKey() === "local-guest" && scope !== undefined,
    running: practiceRunning(), start: practiceStartId(),
    wallet: readData("practice", JSON.stringify([scope, "breathing_stars_v1"]), ""),
    looks: readData("practice", JSON.stringify([scope, "breathing_skins_v1"]), "")
  });
  if (last !== state) {
    store.write("skin-observation", state);
    last = state;
  }
  return true;
}
export default (
  <window title="Isolated Breeze skins" w={720} h={760}>
    <main onFrame={observe}><App /></main>
  </window>
);

// Observe the production shell. Use phone input for taps and system Back.
import { bounds, readData, viewport, writeData } from "ziran";
import { documents } from "ziran/storage/documents";
import { accountKey } from "../src/navigation/launcher-state";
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
  "skin-balance", "skin-wallet", "skin-wallet-back", "skin-pack-0", "skin-tab-2",
  "skin-background-0", "skin-background-1", "skin-background-2", "skin-background-3",
  "skin-position-0", "skin-position-1", "skin-position-2",
  "skin-style-0", "skin-style-1", "skin-style-2", "skin-style-3",
  "skin-center-0", "skin-center-1", "skin-apply", "skin-cancel", "skin-confirm",
  "practice-whm-circle", "practice-whm-exit", "practice-whm-exit-discard",
  "practice-patterns-circle", "practice-patterns-exit", "practice-patterns-exit-discard"
];
// Only the offline Moto fixture gets a week of earned Stars. Clear the
// marker before buying so restart checks read the real persisted wallet.
let week = store.read("skin-week").text === "1";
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
  const visible: Record<string, { x: number; y: number; width: number; height: number }> = {};
  for (const id of ids) {
    const box = bounds(id);
    if (box && box.width > 0 && box.height > 0) visible[id] = box;
  }
  const state = JSON.stringify({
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

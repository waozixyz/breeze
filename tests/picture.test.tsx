// Mounted only in the disposable, offline Moto test package.
import { bounds, viewport } from "ziran";
import { documents } from "ziran/storage/documents";
import { practiceRunning, startExercise } from "waozi/practice/embedded";
import { meditationProgress } from "waozi/practice/runners/meditation.tsx";
import { systemPicture } from "waozi/practice/picture-in-picture.tsx";
import { accountKey } from "../src/navigation/launcher-state";
import { selectTab } from "../src/shell/state";
import { App } from "../app";

const store = documents("breeze");
if (store.read("picture-test").text !== "guest") throw "Run tests/check-picture-android.py";
let started = false;
let last = "";
function observe() {
  if (!started) {
    if (accountKey() !== "local-guest" || !bounds("practice-home-carousel")) return false;
    selectTab("practice");
    started = startExercise("meditation");
    return true;
  }
  const state = meditationProgress().state;
  const text = JSON.stringify({ running: practiceRunning(), picture: systemPicture.value,
    elapsed: state.elapsedSeconds, paused: state.paused, width: viewport().width,
    controls: !!bounds("practice-meditation-circle"), pause: bounds("practice-meditation-pause") });
  if (text !== last) {
    store.write("picture-state", text);
    last = text;
  }
  return false;
}
export default (
  <window title="Breeze isolated picture" w={720} h={760}>
    <main onFrame={observe}><App /></main>
  </window>
);

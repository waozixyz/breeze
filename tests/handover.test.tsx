// Private-display fixture: the production shell, replaced by a newer build of itself.
import { print } from "ziran";
import { env } from "ziran/process/command";
import { documents } from "ziran/storage/documents";
import {
  miniPlayer,
  practiceHandOver,
  practiceRunning,
  startExercise
} from "waozi/practice/embedded";
import { App } from "../app";
import { selectTab, tab } from "../src/shell/state";

const build: number = 1;
if (documents("breeze").read("isolated-close").text !== "1") {
  throw "Run tests/check-handover.sh";
}

const wanted = build === 1 ? env("BREEZE_TEST_PRACTICE") ?? "" : "";
let started = -1;
let moved = false;
let last = -1;

export default (
  <window title="Breeze handover" w={390} h={780}>
    <App />
    <div
      onFrame={(time) => {
        if (wanted && started < 0 && startExercise(wanted)) started = time;
        // The guide needs a moment to appear before its player can float.
        if (started >= 0 && !moved && time - started > 3000 && env("BREEZE_TEST_TAB")) {
          moved = selectTab("diary");
        }
        if (time - last < 200) return { nextFrame: last + 200 };
        last = time;
        print("state " + JSON.stringify({
          build,
          tab: tab.value,
          mini: miniPlayer.value,
          open: practiceRunning(),
          session: practiceHandOver() ?? null
        }));
        return { nextFrame: time + 200 };
      }}
    />
  </window>
);

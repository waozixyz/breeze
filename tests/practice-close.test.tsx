// Private-display fixture: production shell, local storage, no phone providers.
import { documents } from "ziran/storage/documents";
import {
  miniPlayer,
  practiceRunning,
  startExercise,
} from "waozi/practice/embedded";
import { App } from "../app";
import { selectTab, tab } from "../src/shell/state";

if (documents("breeze").read("isolated-close").text !== "1") {
  throw "Run tests/check-practice-close.sh";
}

export default (
  <window title="Breeze isolated Practice close" w={390} h={780}>
    <App />
    <div style="position:fixed;top:0;left:0;z-index:30000">
      <button
        id="fixture-start"
        onClick={() => {
          selectTab("practice");
          if (!startExercise("meditation")) throw "Meditation did not start";
          return true;
        }}
      >
        Start
      </button>
      <button id="fixture-diary" onClick={() => selectTab("diary")}>
        Diary
      </button>
      {practiceRunning() ? (
        <span id="fixture-running">Running</span>
      ) : undefined}
      {miniPlayer.value ? <span id="fixture-mini">Floating</span> : undefined}
      {tab.value === "diary" ? (
        <span id="fixture-in-diary">Diary selected</span>
      ) : undefined}
    </div>
  </window>
);

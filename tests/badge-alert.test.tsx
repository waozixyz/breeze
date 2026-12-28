// The production shell with sessions that finish on a schedule, so that badges
// are earned the way they are in the app. tests/badge-alert.py drives it.
import { bounds, parseJson, print, signal } from "ziran";
import { documents } from "ziran/storage/documents";
import {
  finishSession,
  goHome,
  openPractice,
  screen,
  setAchievementAlertPreference,
  snapshot
} from "waozi/practice/state.ts";
import { chooseProfileLanguage, profileLanguage } from "waozi/entity/profile";
import { App } from "../app";
import { openPage, page } from "../src/navigation/launcher-state";
import { tab } from "../src/shell/state";

interface Step {
  /** Seconds after the records are ready. */
  at: number;
  /** Finish a session of this kind. */
  activity?: number;
  item?: string;
  /** Or only start one, leave it, open Habits or change the setting. */
  go?: "start" | "leave" | "habits" | "off" | "on";
}

const text = documents("breeze").read("isolated-badge-alert").text;
if (typeof text !== "string" || text === "") throw "Run tests/badge-alert.py";
const plan = parseJson(text).value as {
  /** A language code for the profile, or "" to leave it. */
  language: string;
  /** Show a text field in the corner, to see that a badge leaves it alone. */
  field?: boolean;
  steps: Step[];
};
const typed = signal("");

const ids = [
  "practice-achievement-alert",
  "practice-achievement-open",
  "practice-achievement-name",
  "practice-achievement-alerts",
  "practice-results-done",
  "practice-mood-1",
  "practice-mood-5",
  "badge-detail",
  "badge-back",
  "badge-close",
  "entity-achievements",
  "fixture-field"
];
let chosen = false;
let started = -1;
let next = 0;
let last = "";

function run(step: Step): void {
  if (step.go === "habits") {
    openPage("habits");
  } else if (step.go === "start") {
    openPractice("meditation");
  } else if (step.go === "leave") {
    goHome();
  } else if (step.go !== undefined) {
    setAchievementAlertPreference(step.go === "on");
  } else if (step.activity !== undefined) {
    finishSession(
      step.activity,
      Math.floor(Date.now() / 1000) - 700,
      step.activity === 0 ? [48, 65, 80] : [],
      {
        version: 1,
        duration_seconds: 600,
        repetitions: step.activity === 2 ? 3 : 0,
        start_seconds: 0,
        end_seconds: 0,
        cycles: step.activity === 3 ? 12 : 0,
        item: step.item ?? "",
        title: ""
      },
      true
    );
  }
}

function observe(time: number): boolean {
  if (snapshot.value.data !== undefined && started < 0) {
    if (plan.language === profileLanguage()) {
      started = time;
    } else if (!chosen) {
      chosen = true;
      chooseProfileLanguage(plan.language);
    }
  }
  let changed = false;
  while (started >= 0 && next < plan.steps.length &&
         time - started >= plan.steps[next].at * 1000) {
    run(plan.steps[next++]);
    changed = true;
  }
  const visible: Record<string, unknown> = {};
  for (const id of ids) {
    const box = bounds(id);
    if (box && box.width > 0 && box.height > 0) {
      visible[id] = { x: box.x, y: box.y, width: box.width, height: box.height };
    }
  }
  const state = JSON.stringify({
    step: next, tab: tab.value, page: page.value, screen: screen.value,
    typed: typed.value, visible
  });
  if (state !== last) {
    last = state;
    print("ALERT " + state);
  }
  return changed;
}

export default (
  <window title="Breeze badge alert" w={360} h={780}>
    <main onFrame={observe}>
      <App />
      {plan.field === true ? (
        <input id="fixture-field" value={typed.value}
          style="position:fixed;right:0;top:0;width:340px;height:40px;z-index:9"
          onInput={(text) => { typed.value = text; }} />
      ) : undefined}
    </main>
  </window>
);

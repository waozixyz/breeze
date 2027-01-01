import { AppState } from "react-native";
import type { Signal } from "ziran";
import { homeDialogs, practiceScrollKey, startAhead } from "waozi/practice/embedded";
import { nativeTab, page, pins } from "../navigation/launcher-state";
import { tab, type Tab } from "./state";

// Styles, texts and pictures of a page are worked out on its first visit, which takes
// a slow phone three times as long as every later one. Each page of the bottom bar, the
// diary and what opens over the page in view are therefore built once while nobody
// touches Breeze.
const built: Record<string, boolean> = {};

const over: Record<string, Signal<boolean>[] | undefined> = {
  practice: homeDialogs
};

type Preparation = () => (finished: boolean) => void;

function nextDialog(shown: string): Preparation | undefined {
  const dialogs = over[shown] ?? [];
  const index = dialogs.findIndex((_, at) => !built[shown + "/" + String(at)]);
  if (index < 0) {
    return undefined;
  }
  return () => {
    dialogs[index].value = true;
    return (finished) => {
      built[shown + "/" + String(index)] = finished;
      dialogs[index].value = false;
    };
  };
}

// Start is the most likely touch on Practice, so its page comes first.
function nextStart(shown: string): Preparation | undefined {
  const start = shown === "practice" ? startAhead() : undefined;
  if (start === undefined || built["practice/start/" + start.id]) {
    return undefined;
  }
  return () => {
    const back = start.show();
    return (finished) => {
      built["practice/start/" + start.id] = finished;
      back();
    };
  };
}

/** Shows the next page that was not open yet; its result goes back. */
export function nextPage(): Preparation | undefined {
  // A hidden banner yields idle frames. Do not spend them building other pages.
  if (AppState.currentState === "background") return undefined;
  // Preparing a tab also rebuilds the visible page before the next tap.
  // Keep Results ready for a mood or Done. Its tree has no home dialogs to warm.
  if (tab.value === "practice" && practiceScrollKey() === "practice-results") return undefined;
  const shown = tab.value === "profile" ? page.value : tab.value;
  built[shown] = true;
  // Every speculative page forces a synchronous restore of the visible list.
  // Leave the Habits tab free for check-ins and its own row preparation.
  if (shown === "habits") return undefined;
  const start = nextStart(shown);
  if (start !== undefined) {
    return start;
  }
  const id = [...pins.value, "apps", "diary"].find((candidate) => !built[candidate]);
  if (id === undefined) {
    return nextDialog(shown);
  }
  return () => {
    const beforeTab: Tab = tab.value;
    const beforePage = page.value;
    const destination = nativeTab(id);
    page.value = destination !== undefined ? "account" : id;
    tab.value = destination ?? "profile";
    return (finished) => {
      // A touch ends the work; the page gets its turn again later.
      built[id] = finished;
      tab.value = beforeTab;
      page.value = beforePage;
    };
  };
}

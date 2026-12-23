import { page, pins } from "../navigation/launcher-state";
import { tab, type Tab } from "./state";

// Styles, texts and pictures of a page are worked out on its first visit, which takes
// a slow phone three times as long as every later one. Each page of the bottom bar is
// therefore built once while nobody touches Breeze.
const built: Record<string, boolean> = {};

/** Shows the next page that was not open yet; its result goes back. */
export function nextPage(): (() => (finished: boolean) => void) | undefined {
  const shown = tab.value === "profile" ? page.value : tab.value;
  built[shown] = true;
  const id = [...pins.value, "apps"].find((candidate) => !built[candidate]);
  if (id === undefined) {
    return undefined;
  }
  return () => {
    const beforeTab: Tab = tab.value;
    const beforePage = page.value;
    const own = id === "practice" || id === "diary" || id === "habits";
    page.value = own ? "account" : id;
    tab.value = own ? (id as Tab) : "profile";
    return (finished) => {
      // A touch ends the work; the page gets its turn again later.
      built[id] = finished;
      tab.value = beforeTab;
      page.value = beforePage;
    };
  };
}

// A newer build that starts takes over the window of the running one. This is what the
// old one gives it, so that the person goes on exactly where they were.

import { native } from "ziran";
import { isObject } from "ziran/json/json";
import { miniHidden, miniPlayer, minimizePractice } from "waozi/practice/embedded";
import { practiceHandOver, takeOverPractice } from "waozi/practice/embedded";
import type { PracticeTabSession } from "waozi/practice/embedded";
import { accountKey, page } from "../navigation/launcher-state";
import { tab } from "./state";
import type { Tab } from "./state";

const tabs: Tab[] = ["practice", "diary", "habits", "profile"];
const patience = 20000;

let waiting: { owner: string; page: string; practice: unknown; until: number } | undefined;
let mini = false;
let hidden = false;

/** Offer the state of this window. KEEP stores text that is not saved yet. */
export function offerHandOver(keep: () => void): void {
  (native("window.handOver") as (save: () => unknown) => boolean)(() => {
    keep();
    return {
      owner: accountKey(),
      tab: tab.value,
      page: page.value,
      mini: miniPlayer.value,
      hidden: miniHidden.value,
      practice: practiceHandOver() ?? null
    };
  });
}

/** Open the tab of the window that this one replaces. */
export function takeOverWindow(): void {
  const saved = (native("window.handedOver") as () => unknown)();
  if (!isObject(saved)) return;
  const open = tabs.find((name) => name === saved.tab);
  if (open !== undefined) tab.value = open;
  mini = saved.mini === true;
  hidden = saved.hidden === true;
  waiting = {
    owner: typeof saved.owner === "string" ? saved.owner : "",
    page: typeof saved.page === "string" ? saved.page : "account",
    practice: saved.practice,
    until: Date.now() + patience
  };
}

/** Restore what belongs to the account, as soon as the account is there. */
export function takeOverFrame(session: PracticeTabSession): boolean {
  const saved = waiting;
  if (saved === undefined) return false;
  if (Date.now() >= saved.until) {
    waiting = undefined;
    return false;
  }
  const owner = accountKey();
  if (owner === "") return false;
  if (owner !== saved.owner) {
    waiting = undefined;
    return false;
  }
  page.value = saved.page;
  if (!isObject(saved.practice)) {
    waiting = undefined;
    return true;
  }
  if (!takeOverPractice(session, saved.practice)) return false;
  waiting = undefined;
  if (mini) minimizePractice(!hidden);
  return true;
}

/** Whether a session of the old window still waits for its account. */
export function takingOver(): boolean {
  return waiting !== undefined;
}

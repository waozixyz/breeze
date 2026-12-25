// The desktop notification-area indicator: Breeze's status, window toggle,
// practice shortcuts and today's habits. Closing the window hides Breeze to
// the indicator while a desktop host shows it.

import { close, service } from "ziran";
import { now } from "ziran/time/time";
import {
  hideTray,
  setWindowVisible,
  showTray,
  trayCapabilities,
  trayEvents
} from "ziran/tray/tray";
import type { TrayEvent, TrayIndicator, TrayItem } from "ziran/tray/tray";
import { checkInToday, todayHabits } from "waozi/habits/embedded";
import type { HabitsTabSession, TodayHabit } from "waozi/habits/embedded";
import {
  practiceName,
  practiceRunning,
  practiceScrollKey,
  runningPractice,
  startExercise
} from "waozi/practice/embedded";
import icon from "../../assets/tray.png";
import { t } from "../i18n/locale";
import type { Tab } from "./state";

const practiceKeys = [
  "whm",
  "meditation",
  "sunsalutation",
  "patterns",
  "taichi",
  "astral_projection",
  "workout"
];
const refreshInterval = 1000;
const labelLimit = 120;

export interface TrayOptions {
  beforeQuit: () => void;
  locale: () => number;
  habits: HabitsTabSession;
  open: (tab: Tab) => void;
  openReminders: () => void;
}

export interface BreezeTray {
  frame: (time: number) => boolean;
  /** NEXT, or earlier where a tray icon has events to ask for. */
  due: (time: number, next: number) => number;
  /** The window's close handler: false keeps Breeze running in the indicator. */
  closeRequest: () => boolean;
  show: (raise?: boolean) => void;
}

function shortLabel(text: string): string {
  return text.length > labelLimit ? text.slice(0, labelLimit - 1) + "…" : text;
}

export function createTray(options: TrayOptions): BreezeTray {
  const desktop = trayCapabilities().icon;
  let available = desktop;
  const alarms = service("alarms");
  let session: string | undefined;
  let windowVisible = true;
  let hostVisible = false;
  let published = "";
  let nextRefresh = 0;
  let habits: TodayHabit[] = [];

  function text(key: string): string {
    return t(options.locale(), key);
  }

  // Observe the runner independently of the slower menu refresh. Leaving the
  // runner for home (discard or account switch) is not a completed session.
  function checkCompletion(): void {
    if (practiceRunning()) {
      if (session === undefined) {
        session = runningPractice(options.locale());
      }
    } else if (session !== undefined) {
      const name = session;
      session = undefined;
      if (practiceScrollKey() === "practice-results") {
        // Linux accepts future deadlines only. Keep habit schedules intact.
        alarms(
          JSON.stringify({
            op: "replace",
            prefix: "breeze-session-",
            alarms: [
              {
                id: "breeze-session-complete",
                at: (now() + 1) * 1000,
                title: "Inner Breeze",
                text: name + " · " + text("apps_review_completed")
              }
            ]
          })
        );
      }
    }
  }

  function indicator(): TrayIndicator {
    const locale = options.locale();
    const running = runningPractice(locale);
    const menu: TrayItem[] = [];
    if (running !== undefined) {
      menu.push({
        id: "status",
        label: shortLabel(text("breeze_tray_running").replace("%s", running)),
        enabled: false
      });
    }
    menu.push({
      id: windowVisible ? "hide" : "show",
      label: text(windowVisible ? "breeze_tray_hide" : "breeze_tray_show")
    });
    menu.push({ separator: true });
    const practices: TrayItem[] = practiceKeys.map((key) => ({
      id: "practice-" + key,
      label: shortLabel(practiceName(key, locale))
    }));
    menu.push({
      id: "practice",
      label: text("breeze_tray_start_practice"),
      enabled: running === undefined,
      children: practices
    });
    habits = (todayHabits(options.habits) ?? []).filter((habit) => habit.name !== "");
    if (habits.length > 0) {
      const entries: TrayItem[] = [];
      for (let index = 0; index < habits.length; index++) {
        const habit = habits[index];
        entries.push({
          id: "habit-" + index,
          label: shortLabel(habit.name),
          toggle: "check",
          checked: habit.done,
          enabled: !habit.done || !habit.quick
        });
      }
      menu.push({
        id: "habits",
        label: text("breeze_tray_habits"),
        children: entries
      });
    }
    menu.push({ separator: true });
    menu.push({ id: "reminders", label: text("breaks_title") });
    menu.push({ id: "quit", label: text("breeze_tray_quit") });
    return {
      id: "breeze",
      title: "Inner Breeze",
      tooltip:
        running === undefined ? "" : text("breeze_tray_running").replace("%s", running),
      status: "active",
      icon,
      menu
    };
  }

  function publish(): void {
    const next = indicator();
    const signature = JSON.stringify(next.menu) + "\n" + next.tooltip;
    if (signature === published) {
      return;
    }
    const shown = showTray(next);
    if (!shown.ok) {
      available = false;
      return;
    }
    published = signature;
  }

  function showWindow(raise = false): void {
    if ((!windowVisible || raise) && setWindowVisible(true).ok) {
      windowVisible = true;
    }
    nextRefresh = 0;
  }

  function hideWindow(): void {
    if (windowVisible && hostVisible && setWindowVisible(false).ok) {
      windowVisible = false;
    }
    nextRefresh = 0;
  }

  function checkIn(index: number): boolean {
    const habit = habits[index];
    if (habit === undefined) {
      return false;
    }
    if (!habit.quick) {
      showWindow();
      options.open("habits");
      return true;
    }
    checkInToday(options.habits, habit.name);
    nextRefresh = 0;
    return true;
  }

  function handle(event: TrayEvent): boolean {
    if (event.type === "activate") {
      if (windowVisible) {
        hideWindow();
      } else {
        showWindow();
      }
      return false;
    }
    const id = event.id;
    if (id === "show") {
      showWindow();
      return false;
    }
    if (id === "hide") {
      hideWindow();
      return false;
    }
    if (id === "quit") {
      options.beforeQuit();
      hideTray();
      close();
      return false;
    }
    if (id === "reminders") {
      showWindow();
      options.openReminders();
      return true;
    }
    if (id.startsWith("practice-")) {
      showWindow();
      options.open("practice");
      return startExercise(id.slice("practice-".length));
    }
    if (id.startsWith("habit-")) {
      return checkIn(Number(id.slice("habit-".length)));
    }
    return false;
  }

  return {
    show: showWindow,
    due(time: number, next: number): number {
      return available ? Math.min(next, time + 100) : next;
    },
    frame(time: number): boolean {
      if (desktop) {
        checkCompletion();
      }
      if (!available) {
        return false;
      }
      if (time >= nextRefresh) {
        publish();
        nextRefresh = time + refreshInterval;
      }
      const drained = trayEvents();
      if (!drained.ok) {
        return false;
      }
      hostVisible = drained.visible;
      if (!hostVisible && !windowVisible) {
        showWindow();
      }
      let changed = false;
      for (let i = 0; i < drained.events.length; i++) {
        changed = handle(drained.events[i]) || changed;
      }
      if (nextRefresh === 0) {
        publish();
        nextRefresh = time + refreshInterval;
      }
      return changed;
    },
    closeRequest(): boolean {
      if (!available || !hostVisible) {
        return true;
      }
      hideWindow();
      return windowVisible;
    }
  };
}

// The Breeze shell: one window, one Entity account and one storage identity,
// with every Waozi sub-app embedded through its published public contract.

import { readData, signal } from "ziran";
import { systemTheme } from "ziran/mui/system";
import { App as DiaryPanel, createDiaryTab } from "waozi-apps/diary/embedded";
import { App as HabitsPanel, createHabitsTab } from "waozi-apps/habits/embedded";
import { App as PracticePanel, createPracticeTab } from "waozi-apps/practice/embedded";
import { habitsScope, selectTab, selectedScope, startBreeze, tab } from "./state";
import type { Tab } from "./state";
import { Guide } from "./guide";
import { Profile } from "./profile";
import { languageCode, t } from "./locale";
import "./app.css";

export const appearance = systemTheme();

const language = signal(0);
let frame: (() => boolean) | undefined;
const practiceSession = createPracticeTab(selectedScope);
const diarySession = createDiaryTab(selectedScope);
const habitsSession = createHabitsTab(habitsScope);

function runFrame(): boolean {
  if (frame === undefined) {
    language.value = readData("entity", "language", 0);
    frame = startBreeze();
    return true;
  }
  return frame();
}

function TabButton(props: { value: Tab }) {
  return (
    <button
      className="mui-tab"
      id={"breeze-tab-" + props.value}
      role="tab"
      aria-selected={tab.value === props.value}
      onClick={() => selectTab(props.value)}
    >
      {t(language.value, "breeze_tab_" + props.value)}
    </button>
  );
}

export function App() {
  return (
    <main
      className={appearance.className() + " breeze"}
      style={appearance.style()}
      onFrame={(time) => {
        const themeChanged = appearance.frame(time);
        const dataChanged = runFrame();
        return themeChanged || dataChanged;
      }}
    >
      <nav
        className="mui-tabs"
        role="tablist"
        aria-label={t(language.value, "breeze_tabs_label")}
      >
        <TabButton value="guide" />
        <TabButton value="practice" />
        <TabButton value="diary" />
        <TabButton value="habits" />
        <TabButton value="profile" />
      </nav>
      <div role="tabpanel" aria-labelledby={"breeze-tab-" + tab.value}>
        {tab.value === "guide" ? (
          <Guide locale={() => language.value} />
        ) : tab.value === "practice" ? (
          <PracticePanel session={practiceSession} locale={() => language.value} />
        ) : tab.value === "diary" ? (
          <DiaryPanel session={diarySession} locale={() => language.value} />
        ) : tab.value === "habits" ? (
          <HabitsPanel
            session={habitsSession}
            locale={() => languageCode(language.value)}
          />
        ) : (
          <Profile locale={() => language.value} />
        )}
      </div>
    </main>
  );
}

export default (
  <window
    title="Breeze"
    w={720}
    h={760}
    bg={
      appearance.result.value.state === "ready"
        ? appearance.result.value.theme.colors.window
        : undefined
    }
  >
    <App />
  </window>
);

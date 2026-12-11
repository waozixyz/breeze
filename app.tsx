// The Breeze shell: one window, one Entity account and one storage identity,
// with every Waozi sub-app embedded through its published public contract.

import { bounds, focus, readData, signal, type Element } from "ziran";
import { languageCodes } from "ziran/i18n/languages";
import { systemTheme } from "ziran/mui/system";
import { now } from "ziran/time/time";
import { App as DiaryPanel, createDiaryTab } from "waozi/diary/embedded";
import { accountSession, profileLanguage } from "waozi/entity/profile";
import { App as HabitsPanel, createHabitsTab } from "waozi/habits/embedded";
import { App as PracticePanel, createPracticeTab } from "waozi/practice/embedded";
import {
  applyLegacyLanguage,
  legacyDisplayLanguage,
  legacyLocalUser,
  legacyMigration,
  legacyPracticeSetting
} from "./legacy";
import { habitsScope, selectTab, selectedScope, startBreeze, tab } from "./state";
import type { Tab } from "./state";
import { Guide } from "./guide";
import { Profile } from "./profile";
import { languageCode, t } from "./locale";
import "./app.css";

export const appearance = systemTheme();

const language = signal(0);
let deviceLanguage = 0;
let frame: (() => boolean) | undefined;
const practicePreferences = {
  legacySetting: legacyPracticeSetting,
  externalAchievementAlerts: true
};
const practiceSession = createPracticeTab(() => {
  if (legacyMigration.value === "loading" || legacyMigration.value === "importing") {
    return undefined;
  }
  const scope = selectedScope();
  const account = accountSession();
  if (account === undefined) {
    return undefined;
  }
  if (scope !== undefined) {
    return { owner: scope.owner, node: scope.node, current: account.current };
  }
  const localUser = legacyLocalUser();
  return localUser === ""
    ? undefined
    : { owner: "", node: "", localUser, current: account.current };
}, practicePreferences);

interface PracticeAlertUI {
  preference: (locale: () => number) => Element;
  notice: (locale: () => number) => Element;
}

const practiceAlerts = (practiceSession as { achievementAlertUI?: PracticeAlertUI })
  .achievementAlertUI;
interface PracticePictureUI {
  active: () => boolean;
  hide: () => void;
  preference: (locale: () => number, android: boolean) => Element | undefined;
}

const practicePicture = (practiceSession as { pictureInPictureUI?: PracticePictureUI })
  .pictureInPictureUI;
interface PracticeBackgroundUI {
  hide: () => void;
  preference: (locale: () => number, android: boolean) => Element | undefined;
}
const practiceBackground = (practiceSession as { backgroundPlaybackUI?: PracticeBackgroundUI })
  .backgroundPlaybackUI;
const diarySession = createDiaryTab(() => {
  const scope = selectedScope();
  const localUser = legacyLocalUser();
  return scope ?? (localUser === "" ? undefined : { owner: "", node: "", localUser });
});
let archiveOpened = false;
let restoreArchiveFocus = false;
const habitsSession = createHabitsTab(habitsScope, {
  picture: () => undefined,
  open: () => {
    restoreArchiveFocus = archiveOpened;
    archiveOpened = false;
    selectTab("profile");
    return "queued";
  }
});

function openHabitsArchive(): void {
  if (habitsSession.archive.open()) {
    archiveOpened = true;
    selectTab("habits");
  }
}

function profileHabitsFrame(time: number): boolean {
  if (tab.value !== "profile") {
    return false;
  }
  const changed = habitsSession.frame(time);
  if (
    restoreArchiveFocus &&
    habitsSession.archive.scope() !== undefined &&
    bounds("habits-archive")
  ) {
    restoreArchiveFocus = false;
    focus("habits-archive");
    return true;
  }
  return changed;
}

function runFrame(): boolean {
  if (frame === undefined) {
    deviceLanguage = readData("entity", "language", 0);
    language.value = deviceLanguage;
    frame = startBreeze();
    return true;
  }
  const changed = frame();
  applyLegacyLanguage();
  const code = profileLanguage() || legacyDisplayLanguage();
  let index = deviceLanguage;
  // Entity owns explicit profile language. The scalar stores device language.
  for (let candidate = 0; candidate < languageCodes.length; candidate++) {
    if (languageCodes[candidate] === code) {
      index = candidate;
      break;
    }
  }
  if (language.value !== index) {
    language.value = index;
    return true;
  }
  return changed;
}

function TabButton(props: { value: Tab }) {
  return (
    <button
      className="mui-tab"
      id={"breeze-tab-" + props.value}
      role="tab"
      aria-selected={tab.value === props.value}
      onClick={() => {
        if (props.value !== tab.value) {
          archiveOpened = false;
          restoreArchiveFocus = false;
        }
        selectTab(props.value);
      }}
    >
      {t(language.value, "breeze_tab_" + props.value)}
    </button>
  );
}

export function App() {
  const picture = practicePicture?.active() === true;
  const system = appearance.result.value;
  const android = system.state === "ready" && system.theme.source === "android";
  return (
    <main
      className={appearance.className() + " breeze"}
      style={appearance.style()}
      onFrame={(time) => {
        const themeChanged = appearance.frame(time);
        const dataChanged = runFrame();
        if (tab.value !== "practice") {
          practicePicture?.hide();
          practiceBackground?.hide();
        }
        const habitsChanged = profileHabitsFrame(time);
        const practiceChanged =
          practiceAlerts !== undefined &&
          tab.value !== "practice" &&
          practiceSession.frame(now() * 1000);
        return themeChanged || dataChanged || habitsChanged || practiceChanged;
      }}
    >
      {picture ? undefined : practiceAlerts?.notice(() => language.value)}
      <nav
        className="mui-tabs"
        role="tablist"
        when={!picture}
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
        ) : undefined}
        {picture ? undefined : (
          <Profile
            active={() => tab.value === "profile"}
            locale={() => language.value}
            habits={habitsSession}
            openArchive={openHabitsArchive}
            practicePreference={
              <div>
                {practiceAlerts?.preference(() => language.value)}
                {practicePicture?.preference(() => language.value, android)}
                {practiceBackground?.preference(() => language.value, android)}
              </div>
            }
          />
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

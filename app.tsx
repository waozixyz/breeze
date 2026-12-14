// The Breeze shell: one window, one Entity account and one storage identity,
// with every Waozi sub-app embedded through its published public contract.

import { bounds, focus, readData, signal, type Element } from "ziran";
import { languageCodes } from "ziran/i18n/languages";
import { profileTheme } from "waozi/entity/profile";
import { breezeTheme } from "./theme";
import { offerPracticeHabit } from "waozi/habits/embedded";
import type { LinkTarget } from "waozi/habits/links";
import { now } from "ziran/time/time";
import { App as DiaryPanel, createDiaryTab } from "waozi/diary/embedded";
import { accountSession, profileLanguage } from "waozi/entity/profile";
import { App as HabitsPanel, createHabitsTab } from "waozi/habits/embedded";
import {
  App as PracticePanel,
  createPracticeTab,
  miniPlayer,
  expandMiniPlayer,
  practiceRunning,
  setMiniPlayerHost,
  practiceScrollKey
} from "waozi/practice/embedded";
import {
  applyLegacyLanguage,
  legacyDisplayLanguage,
  legacyLocalUser,
  legacyMigration,
  legacyPracticeSetting
} from "./legacy";
import {
  habitsScope as resolveHabitsScope,
  selectTab,
  selectedScope,
  startBreeze,
  tab
} from "./state";
import type { Tab } from "./state";
import { navigationTop } from "./launcher-state";
import { BottomNav } from "./bottom-nav";
import { Guide } from "./guide";
import { pageBack, Profile } from "./profile";
import { achievements, registerAchievements } from "./achievements";
import { languageCode } from "./locale";
import { MiniPlayer } from "./mini-player";
import "./app.css";

export const appearance = profileTheme(breezeTheme);

// All embedded clients ask for the current scope while polling and rendering.
// Keep one signed-in selection for the lifetime of its Entity session. Guest
// selection can change independently while importing local data.
let sharedScope: ReturnType<typeof resolveHabitsScope>;
let scopeCurrent: (() => boolean) | undefined;

function habitsScope() {
  const held = sharedScope;
  if (held !== undefined && scopeCurrent?.()) {
    const selected = selectedScope();
    if (selected?.owner === held.owner && selected.node === held.node) {
      return held;
    }
  }
  const next = resolveHabitsScope();
  sharedScope = next !== undefined && next.owner !== "" ? next : undefined;
  scopeCurrent = sharedScope === undefined ? undefined : accountSession()?.current;
  return next;
}

let lastShellPoll = -1;
let polledTab: Tab | undefined;
const language = signal(0);
let deviceLanguage = 0;
let frame: (() => boolean) | undefined;
const practicePreferences = {
  offerHabit: (target: LinkTarget, name: string) =>
    offerPracticeHabit(habitsSession, target, name),
  legacySetting: legacyPracticeSetting,
  ledger: achievements.ledger,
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
const practiceBackground = (
  practiceSession as { backgroundPlaybackUI?: PracticeBackgroundUI }
).backgroundPlaybackUI;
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

registerAchievements(practiceSession, habitsSession, diarySession);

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

setMiniPlayerHost(() => navigate("habits"));

function expandPractice(): void {
  expandMiniPlayer();
  selectTab("practice");
}

function navigate(value: Tab): boolean {
  if (value === "practice" && miniPlayer.value) {
    expandPractice();
    return true;
  }
  if (value === tab.value) {
    return false;
  }
  archiveOpened = false;
  restoreArchiveFocus = false;
  return selectTab(value);
}

export function App() {
  // The shell stays mounted when Android enters or leaves picture-in-picture.
  const picture = () => practicePicture?.active() === true;
  const floating = () => miniPlayer.value && !picture() && tab.value !== "practice";
  const player = () => picture() || tab.value === "practice";
  const fullscreen = () => picture() || (tab.value === "practice" && practiceRunning());
  const notice = practiceAlerts?.notice(() => language.value);
  const system = appearance.result.value;
  const android = system.state === "ready" && system.theme.source === "android";
  return (
    <main
      className={
        appearance.className() +
        (navigationTop.value ? " breeze breeze-nav-top" : " breeze")
      }
      style={appearance.style()}
      onKeyDown={(event) => event.key === "Escape" && pageBack(tab.value)}
      onFrame={(time) => {
        // Runners, audio and text input have their own callbacks. Once the
        // shell is ready, poll its background services independently of vsync.
        const active = tab.value;
        if (
          miniPlayer.value &&
          !picture() &&
          (active === "practice" || !practiceRunning())
        ) {
          expandPractice();
          return true;
        }
        if (
          active === polledTab &&
          // Practice owns the live clock, media and pending session writes.
          // Resume offscreen panels when the user returns to the shell.
          (fullscreen() ||
            ((floating() || active === "practice" || active === "diary") &&
              time >= lastShellPoll &&
              time - lastShellPoll < 100)) &&
          legacyMigration.value !== "loading" &&
          legacyMigration.value !== "importing"
        ) {
          return false;
        }
        lastShellPoll = time;
        polledTab = active;
        // Resolve colors after the account poll so the palette and selected
        // appearance controls change in the same frame.
        const dataChanged = runFrame();
        const themeChanged = appearance.frame(time);
        if (!player() && !floating()) {
          practicePicture?.hide();
          practiceBackground?.hide();
        }
        const habitsChanged = profileHabitsFrame(time);
        const practiceChanged =
          practiceAlerts !== undefined &&
          !player() &&
          !floating() &&
          practiceSession.frame(now() * 1000);
        return themeChanged || dataChanged || habitsChanged || practiceChanged;
      }}
    >
      {picture() ? undefined : notice}
      <div key={player() ? practiceScrollKey() : tab.value} className="breeze-content">
        {player() ? (
          <PracticePanel session={practiceSession} locale={() => language.value} />
        ) : tab.value === "diary" ? (
          <DiaryPanel session={diarySession} locale={() => language.value} />
        ) : tab.value === "habits" ? (
          <HabitsPanel
            session={habitsSession}
            locale={() => languageCode(language.value)}
          />
        ) : undefined}
        {picture() ? undefined : (
          <Profile
            active={() => tab.value === "profile"}
            locale={() => language.value}
            habits={habitsSession}
            achievements={achievements}
            openArchive={openHabitsArchive}
            openPractice={() => {
              if (miniPlayer.value) {
                expandPractice();
                return;
              }
              const open = practiceSession.openHome;
              if (open !== undefined) {
                open();
              }
            }}
            practicePreference={() => (
              <div>
                {practiceAlerts?.preference(() => language.value)}
                {practicePicture?.preference(() => language.value, android)}
                {practiceBackground?.preference(() => language.value, android)}
              </div>
            )}
          />
        )}
      </div>
      {fullscreen() ? undefined : (
        <BottomNav active={tab.value} locale={language.value} onSelect={navigate} />
      )}
      {fullscreen() ? undefined : <Guide locale={() => language.value} />}
      {floating() ? (
        <MiniPlayer locale={language.value} expand={expandPractice}>
          <PracticePanel session={practiceSession} locale={() => language.value} />
        </MiniPlayer>
      ) : undefined}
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

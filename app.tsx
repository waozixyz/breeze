import { Panel as RoutinesPanel, createRoutinesModule } from "waozi/routines/embedded";
import { practiceEvidence, practiceKeys } from "./src/shell/routine-practice";
import { homeKey } from "./src/launch/keys";
import { launchTarget } from "./src/launch/controls";
import { reminderTarget } from "./src/reminders/controller";
// The Breeze shell: one window, one Entity account and one storage identity,
// with every Waozi sub-app embedded through its published public contract.

import { syncBusy, syncEnabled, syncFrame } from "./src/sync/settings";
import { createDiaryBackup } from "waozi/diary/backup";
import { createHabitsBackup } from "waozi/habits/backup";
import { createPracticeBackup } from "waozi/practice/backup";
import { listSession } from "./src/lists/store";
import {
  backupFrame,
  connectBackup,
  busy as backupBusy,
  running as backupRunning
} from "./src/backup/state";
import { BackupDialog } from "./src/profile/data";
import { connectLumi } from "./src/shell/lumi-tools";
import { ReportDialog, reportFrame } from "./src/profile/report";
import { isObject } from "ziran/json/json";
import { parseJson, readData, signal } from "ziran";
import { languageCodes } from "ziran/i18n/languages";
import { documents } from "ziran/storage/documents";
import { Platform } from "react-native";
import * as server from "ziran/server/server";
import * as socket from "ziran/websocket/websocket";
import { readLanPairingCode, startLanPairing } from "waozi/entity/lan-pairing";
import { offerDirectPairing, profileTheme } from "waozi/entity/profile";
import { breezeTheme } from "./src/profile/theme";
import { desktopDisplay, displayFrame, displayKey } from "./src/profile/display";
import { habitArchiveDropVisible, offerPracticeHabit } from "waozi/habits/embedded";
import type { LinkTarget } from "ziran/app/links";
import type { Status } from "ziran/rpc/reply";
import { createEmbeddedDiary, EmbeddedDiary } from "waozi/diary/embedded";
import {
  accountSession,
  profileLanguage,
  standaloneAccountsDue
} from "waozi/entity/profile";
import {
  App as HabitsPanel,
  createHabitsModule,
  routineDayOpen,
  routineRequest
} from "waozi/habits/embedded";
import { createLinkRegistry } from "ziran/app/links";
import type { LinkOpen } from "ziran/app/links";
import {
  App as PracticePanel,
  createPracticeRuntime,
  startExercise,
  startHostedExercise,
  miniPlayer,
  expandMiniPlayer,
  practiceRunning,
  setMiniPlayerHost,
  practiceScrollKey,
  practiceStartId,
  setToastLocale
} from "waozi/practice/embedded";
import {
  applyLegacyLanguage,
  applyLegacyStyle,
  legacyDisplayLanguage,
  legacyLocalUser,
  legacyMigration,
  legacyPracticeSetting
} from "./src/migration/legacy";
import {
  habitsScope as resolveHabitsScope,
  selectTab,
  selectedScope,
  startBreeze,
  tab
} from "./src/shell/state";
import type { Tab } from "./src/shell/state";
import {
  accountKey,
  loadLauncher,
  openPage,
  page
} from "./src/navigation/launcher-state";
import { AppBar } from "./src/navigation/app-bar";
import { BottomNav } from "./src/navigation/bottom-nav";
import { Guide } from "./src/shell/guide";
import { ClearDataNotice, clearFrame, clearing } from "./src/profile/clear-data";
import { pageBack, Profile } from "./src/profile/profile";
import { achievements, registerAchievements } from "./src/profile/achievements";
import { badgeArt } from "./src/profile/badge-art";
import { openBadge } from "./src/profile/badge-gallery";
import { languageCode } from "./src/i18n/locale";
import { createTray } from "./src/shell/tray";
import { nextPage } from "./src/shell/ahead";
import { refreshCatalog } from "./src/guests/catalog";
import { guestsDebugEnabled } from "./src/guests/debug";
import { flushGuestMetrics } from "./src/guests/runtime";
import { catalogGuests } from "./src/guests/catalog";
import {
  frame as guestsFrame,
  guestsBusy,
  installRecord,
  installState,
  startInstall
} from "./src/guests/install";
import { env } from "ziran/process/command";
import { now } from "ziran/time/time";
import { MiniPlayer } from "./src/shell/mini-player";
import {
  remindersDue,
  remindersFrame,
  setReminderAnnouncement
} from "./src/breaks/controller";
import { updateDue, updateFrame } from "./src/profile/update";
import {
  AudioMigrationNotice,
  audioMigrationBusy,
  audioMigrationFrame
} from "./src/migration/audio-frame";
import { UpdateNotice } from "./src/profile/update-view";
import { BreakNotice } from "./src/breaks/view";
import "./src/shell/app.css";

export const appearance = profileTheme(breezeTheme);

if (Platform.OS !== "web" && Platform.OS !== "windows") {
  offerDirectPairing({
    start: (options) => startLanPairing(options, { server, socket }),
    parse: readLanPairingCode
  });
}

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
let lastShellChange = -1;

// Habits and Practice keep everything in documents: a tick, a finished session or
// a write by another process counts here and wakes the window.
const followed = [documents("habits"), documents("practice")];
let seenDocuments: number | undefined;

function followedChanges(): number | undefined {
  let count = 0;
  for (const store of followed) {
    const changes = store.changes?.();
    if (changes === undefined) {
      return undefined;
    }
    count += changes;
  }
  return count;
}

/**
 * When the shell has to look at its services again. Accounts, the diary, the theme
 * and the documents of Habits and Practice say so themselves and wake the window.
 * After two seconds without a change, once a second is enough for the rest.
 */
function shellDue(time: number): number {
  if (
    legacyMigration.value === "loading" ||
    legacyMigration.value === "importing" ||
    guestsBusy() ||
    clearing() ||
    (tab.value === "profile" && page.value === "guests")
  ) {
    return time;
  }
  // Each poll reads storage, which shows as late frames in a session on slow phones.
  if (practiceRunning()) {
    return lastShellPoll + 1000;
  }
  const changes = followedChanges();
  if (changes !== seenDocuments) {
    return time;
  }
  const settled = changes !== undefined && time - lastShellChange >= 2000;
  const known = Math.min(standaloneAccountsDue(), diarySession.due()) - Date.now();
  // Signing in computes a step per frame, so its page does not wait.
  if (known <= 0 && (tab.value === "profile" || tab.value === "habits")) {
    return time;
  }
  return Math.min(
    lastShellPoll + (settled ? 1000 : 100),
    Math.max(time + known, lastShellPoll + 100)
  );
}

// The theme and the break reminders are looked at between polls too.
function sideDue(time: number): number {
  const theme = appearance.due?.() ?? 0;
  return Math.min(
    Math.max(theme, time + 100),
    Math.max(remindersDue(), time + 100),
    Math.max(updateDue(time), time + 100)
  );
}

const language = signal(0);
let deviceLanguage = 0;
let frame: (() => boolean) | undefined;
const practicePreferences = {
  offerHabit: (target: LinkTarget, name: string) =>
    offerPracticeHabit(habitsSession, target, name),
  legacySetting: legacyPracticeSetting,
  ledger: achievements.ledger,
  externalAchievementAlerts: true,
  badges: {
    art: (id: string) => badgeArt[id],
    open: (id: string) => {
      openBadge(id);
      openPage("account", navigate);
    }
  }
};
const guestUser = "breeze.guest";
const practice = createPracticeRuntime(() => {
  const scope = habitsScope();
  if (scope === undefined || scope.owner !== "") {
    return scope && { ...scope, syncPaused: !syncEnabled("practice") };
  }
  return { ...scope, localUser: scope.localUser ?? guestUser };
}, practicePreferences);
const practiceSession = practice.session;
// Practice selects its account on its own first frame. Starting before that
// frame would immediately reset the runner when the selection changes.
let requestedPractice: { key: string; owner: string; binding?: string; until: number } | undefined;

function startRequestedPractice(): boolean {
  const request = requestedPractice;
  if (!request) return false;
  if (request.owner !== accountKey() || tab.value !== "practice" || practiceRunning() ||
      Date.now() >= request.until) {
    requestedPractice = undefined;
    return false;
  }
  const binding = practiceSession.unlockContext();
  if (!binding || !binding.current()) return false;
  if (request.binding === undefined) {
    request.binding = binding.key;
    return true;
  }
  if (request.binding !== binding.key) {
    requestedPractice = undefined;
    return false;
  }
  const key = request.key === "-1" ? homeKey(practiceStartId()) : request.key;
  if (!key) return false;
  requestedPractice = undefined;
  return startExercise(key);
}

const practiceAlerts = practiceSession.achievementAlertUI;
const practicePicture = practiceSession.pictureInPictureUI;
const practiceBackground = practiceSession.backgroundPlaybackUI;
const diarySession = createEmbeddedDiary(
  () => {
    const scope = selectedScope();
    if (scope !== undefined) {
      return scope;
    }
    if (accountSession()?.owner !== "" || legacyMigration.value === "loading") {
      return undefined;
    }
    return { owner: "", node: "", localUser: legacyLocalUser() || guestUser };
  },
  () => {
    selectTab("diary");
  },
  () => syncEnabled("diary")
);
const links = createLinkRegistry(
  () => habitsScope()?.current() === true,
  () => habitsSession.linksChanged()
);
const habitsSession = createHabitsModule(
  () => {
    const scope = habitsScope();
    return scope?.owner ? { ...scope, syncPaused: !syncEnabled("habits") } : scope;
  },
  {
    links: links.store,
    profile: {
      picture: () => undefined,
      open: () => {
        selectTab("profile");
        return "queued";
      }
    }
  }
);
connectBackup(
  () => {
    const key = accountKey();
    listSession.pollLists();
    const journal = diarySession.diary.backup();
    const rows = practice.rows();
    const records = habitsSession.backup();
    if (!key || !journal || !rows || !records || !listSession.lists.value.length)
      return undefined;
    const current = () =>
      accountKey() === key &&
      listSession.scope.value === key &&
      !listSession.failed.value &&
      journal.current() &&
      rows.current() &&
      records.current();
    return {
      key,
      current,
      diary: createDiaryBackup(journal),
      practice: createPracticeBackup(rows),
      habits: createHabitsBackup(records),
      lists: listSession
    };
  },
  () => language.value
);
links.register(diarySession.links);
links.register({
  ...practice.links,
  open: (link: LinkOpen): Status => {
    const open = practice.links.open;
    if (open === undefined) {
      return "unavailable";
    }
    const result = open(link);
    if (result === "ok") {
      selectTab("practice");
    }
    return result as Status;
  }
});

registerAchievements(practiceSession, habitsSession, diarySession);

const tray = createTray({
  beforeQuit: diarySession.keepDraft,
  locale: () => language.value,
  habits: habitsSession,
  open: (value) => {
    navigate(value);
  },
  openReminders: () => openPage("breaks", navigate)
});
setReminderAnnouncement(() => tray.show());

function runFrame(): boolean {
  if (frame === undefined) {
    deviceLanguage = readData("entity", "language", 0);
    language.value = deviceLanguage;
    frame = startBreeze({
      diary: diarySession.service,
      habits: habitsSession.importBatch,
      practice: practice.request
    });
    // One background catalog refresh after start feeds the revocation sweep;
    // trust still comes only from the pinned publisher signature.
    if (guestsDebugEnabled()) {
      refreshCatalog();
    }
  }
  const changed = frame() || clearFrame();
  applyLegacyLanguage();
  applyLegacyStyle();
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

// TEST-ONLY guest automation (BREEZE_GUEST_AUTOPEN=1): arms once, opens the
// Guests page, starts the verified install and opens the result. The metrics
// still come from the real download, open, view, draw and broker stages.
let autoOpenArmed: boolean | undefined;
function guestsAutoOpen(): boolean {
  if (autoOpenArmed === undefined) {
    let requested = "";
    try {
      const value = env("BREEZE_GUEST_AUTOPEN");
      if (value !== null) {
        requested = value;
      }
    } catch {
      // Hosts without a process service never auto-open.
    }
    autoOpenArmed = requested === "1";
  }
  return autoOpenArmed === true;
}

function guestsAutoInstall(): boolean {
  if (!guestsAutoOpen()) {
    return false;
  }
  if (installRecord() !== undefined || installState.value !== undefined) {
    return false;
  }
  const entries = catalogGuests();
  if (entries.length === 0) {
    return false;
  }
  return startInstall(entries[0]);
}

function expandPractice(): void {
  if (desktopDisplay()) tray.show(true);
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
  if (value === "habits") {
    habitsSession.linksChanged();
  }
  return selectTab(value);
}

// A guided step borrows the existing player. Only a saved Practice record can
// complete it. Closing the runner or its results returns to the same checklist.
let routineReturn: { page: "habits" | "practice"; current: () => boolean } | undefined;

function returnToRoutine(): boolean {
  const step = routineReturn;
  if (!step) return false;
  if (tab.value !== step.page || !step.current()) {
    routineReturn = undefined;
    return false;
  }
  if (step.page === "habits" ? routineDayOpen() : practiceScrollKey() !== "practice-home") {
    return false;
  }
  routineReturn = undefined;
  openPage("routines", navigate);
  return true;
}

const routinesSession = createRoutinesModule({
  scope: habitsScope,
  locale: () => languageCode(language.value),
  sync: () => syncEnabled("routines"),
  profile: () => openPage("account", navigate),
  habit: (request) => {
    if (request.op !== "open") return routineRequest(habitsSession, request);
    const scope = habitsScope();
    if (!scope?.current()) return '{"status":"unavailable"}';
    const reply = routineRequest(habitsSession, request);
    if (reply === '{"status":"opened"}') {
      routineReturn = {
        page: "habits",
        current: () => {
          const active = habitsScope();
          return scope.current() && active !== undefined && active.owner === scope.owner &&
            active.node === scope.node && active.localUser === scope.localUser;
        }
      };
      openPage("habits", navigate);
    }
    return reply;
  },
  practice: (key) => {
    const binding = practiceSession.unlockContext();
    if (!binding?.current() || !startHostedExercise(practiceSession, key)) return false;
    routineReturn = { page: "practice", current: binding.current };
    openPage("practice", navigate);
    return true;
  },
  evidence: (key, date) => {
    const scope = habitsScope();
    const selected = practiceSession.scope();
    if (!scope || !scope.current() || !selected || selected.owner !== scope.owner ||
        selected.node !== scope.node || (selected.localUser ?? guestUser) !== (scope.localUser ?? guestUser) ||
        practiceSession.writeStatus() !== "ok") return undefined;
    return practiceEvidence(practiceSession.read(), key, date);
  }
});

connectLumi((name, date, list) => {
  const scope = habitsScope();
  if (!scope?.owner || !scope.current() || accountKey() !== "owner-" + scope.owner) return undefined;
  if (name === "read_routines") return routinesSession.savedRoutines();
  if (name === "read_lists" || name === "read_list") {
    listSession.pollLists();
    if (listSession.failed.value || listSession.scope.value !== accountKey()) return undefined;
    const lists = listSession.lists.value;
    return name === "read_lists" ? lists.map(({ id, name }) => ({ id, name }))
      : lists.find((item) => item.id === list)?.tasks;
  }
  if (name === "read_diary") {
    const source = diarySession.diary.backup();
    if (!source?.current()) return undefined;
    if (!date) return source.journal.achievementDays()?.days;
    const day = source.journal.day(date);
    const entry = parseJson(day.document).value;
    return day.status === "ok" && isObject(entry) && typeof entry.text === "string"
      ? [{ date, text: entry.text }] : undefined;
  }
  if (name === "read_practice") {
    const current = practiceSession.scope();
    if (current?.owner !== scope.owner || current.node !== scope.node) return undefined;
    const sessions = practiceSession.read();
    return sessions.status === "ok" ? sessions.data?.days.map((day) => ({
      ...day, practice: practiceKeys[day.activity]
    })) : undefined;
  }
  const source = habitsSession.backup();
  const rows = source?.current() ? source.read() : undefined;
  if (!rows) return undefined;
  const habits = rows.habits.filter((habit) => !habit.deleted_at);
  if (name === "read_habit_entries") {
    return rows.entries.filter((entry) => !entry.deleted_at && habits.some((habit) => habit.id === entry.habit_id));
  }
  if (name === "read_habit_days") {
    return rows.days.filter((day) => habits.some((habit) => habit.id === day.habit_id));
  }
  return habits.map(({ id, name, description, schedules, deactivated, counter_enabled, counter_target, weekdays, questions, span_goal }) =>
    ({ id, name, description, schedules, deactivated, counter_enabled, counter_target, weekdays, questions, span_goal }));
});

function back(): boolean {
  if (tab.value === "routines") {
    if (!routinesSession.back()) openPage("apps", navigate);
    return true;
  }
  if (pageBack(tab.value)) return true;
  if (tab.value === "diary" || tab.value === "habits") {
    openPage("apps", navigate);
    return true;
  }
  return tab.value === "profile" && navigate("practice");
}

export function App() {
  if (frame === undefined) {
    // Resolve the local identity before building account-scoped navigation
    // and Practice's saved home card. Frame callbacks run after that first
    // tree has already been constructed.
    runFrame();
    loadLauncher();
    practice.frame();
    appearance.frame(0);
    // TEST-ONLY (BREEZE_GUEST_AUTOPEN=1): private-display end-to-end runs
    // open the Guests page and start the pinned install instead of driving
    // the launcher by hand. Never set this in a real environment.
    if (guestsAutoOpen()) {
      openPage("guests");
    }
  }
  // The shell stays mounted when Android enters or leaves picture-in-picture.
  const picture = () => practicePicture?.active() === true;
  const floating = () => miniPlayer.value && !picture() && tab.value !== "practice";
  const player = () => picture() || tab.value === "practice";
  const fullscreen = () => picture() || (tab.value === "practice" && practiceRunning());
  const hideNavigation = () =>
    fullscreen() || (tab.value === "habits" && habitArchiveDropVisible());
  setToastLocale(() => language.value);
  const notice = practiceAlerts?.notice(() => language.value);
  return (
    <main
      className={appearance.className() + " breeze"}
      style={appearance.style()}
      onKeyDown={(event) => displayKey(event) || (event.key === "Escape" && back())}
      onFrame={(time) => {
        // The guest page may have unmounted since the last interaction.
        flushGuestMetrics();
        if (reportFrame()) return true;
        const displayChanged = displayFrame();
        const remindersChanged = remindersFrame(time, practiceRunning());
        // The daily update check throttles itself; this only drives it. The
        // frame clock restarts with the process, so the persistent gate uses
        // Unix seconds from now() instead.
        updateFrame(now());
        // Runners, audio and text input have their own callbacks. Once the
        // shell is ready, poll its background services independently of vsync.
        if (returnToRoutine()) return true;
        const active = tab.value;
        if (
          miniPlayer.value &&
          !picture() &&
          (active === "practice" || !practiceRunning())
        ) {
          expandPractice();
          return true;
        }
        const pollDue =
          requestedPractice === undefined &&
          !backupRunning() &&
          (!audioMigrationBusy() || practiceRunning() || backupBusy()) &&
          !syncBusy() &&
          active === polledTab &&
          time >= lastShellPoll
            ? shellDue(time)
            : time;
        if (time < pollDue) {
          // Tray actions and panel-loss recovery remain live between polls.
          // An open panel follows the same theme, so it is looked at on its own.
          const themeDue = appearance.due?.() ?? time;
          return (
            (themeDue <= time && appearance.frame(time)) ||
            tray.frame(time) ||
            displayChanged ||
            remindersChanged || {
              nextFrame: tray.due(time, Math.min(pollDue, sideDue(time)))
            }
          );
        }
        lastShellPoll = time;
        polledTab = active;
        // Counted before the services read, so a later write is followed again.
        const changes = followedChanges();
        if (changes !== seenDocuments) {
          seenDocuments = changes;
          lastShellChange = time;
        }
        // Resolve colors after the account poll so the palette and selected
        // appearance controls change in the same frame.
        const dataChanged = runFrame();
        const audioChanged = audioMigrationFrame(backupBusy() || practiceRunning() || clearing());
        const syncChanged = syncFrame();
        const listsChanged = listSession.pollLists();
        const themeChanged = appearance.frame(time);
        if (!player() && !floating()) {
          practicePicture?.hide();
          practiceBackground?.hide();
        }
        const practiceChanged = !player() && !floating() && practice.frame(active === "habits");
        const diaryChanged = diarySession.frame();
        const guestsChanged =
          (tab.value === "profile" && page.value === "guests") || guestsBusy()
            ? guestsFrame() || guestsAutoInstall()
            : false;
        if (dataChanged || practiceChanged || diaryChanged) {
          habitsSession.linksChanged();
        }
        const habitsChanged = tab.value !== "habits" && habitsSession.frame(time);
        const target = reminderTarget(language.value, active === "profile");
        const requested = target || launchTarget();
        const routineAlarm = requested.startsWith("routine-") ? requested.slice(8) : "";
        // The checklist keeps processing alarms, writes and account changes
        // while hidden. Its redraw request only belongs to its mounted panel.
        // Navigation from a reminder is handled separately below.
        const routineChanged = routinesSession.frame(time, routineAlarm) && active === "routines";
        const reminded = requested !== "" && !practiceRunning();
        if (reminded && requested === "habits") openPage("habits", navigate);
        else if (reminded && routineAlarm) openPage("routines", navigate);
        else if (reminded) {
          openPage("practice", navigate);
          requestedPractice = { key: requested, owner: accountKey(), until: Date.now() + 10000 };
        }
        const launchStarted = startRequestedPractice();
        const backupChanged = backupFrame();
        const trayChanged = tray.frame(time);
        const changed =
          displayChanged ||
          syncChanged ||
          listsChanged ||
          routineChanged ||
          backupChanged ||
          audioChanged ||
          trayChanged ||
          reminded ||
          launchStarted ||
          remindersChanged ||
          themeChanged ||
          dataChanged ||
          habitsChanged ||
          practiceChanged ||
          diaryChanged ||
          guestsChanged;
        if (changed || lastShellChange < 0) {
          lastShellChange = time;
        }
        const due = shellDue(time);
        const next = Math.min(due, sideDue(time));
        if (changed || due <= time) {
          return changed;
        }
        const nextFrame = tray.due(time, next);
        const quiet =
          time - lastShellChange >= 1000 && !practiceRunning() && !miniPlayer.value;
        const prepare = quiet ? nextPage() : undefined;
        return prepare === undefined ? { nextFrame } : { nextFrame, prepare };
      }}
    >
      <BreakNotice locale={() => language.value} />
      <ClearDataNotice locale={() => language.value} />
      <AudioMigrationNotice locale={() => language.value} />
      <UpdateNotice locale={() => language.value} />
      {picture() ? undefined : notice}
      {hideNavigation() ? undefined : (
        <AppBar active={tab.value} locale={language.value} />
      )}
      <div
        key={
          player()
            ? practiceScrollKey()
            : tab.value === "profile"
              ? page.value
              : tab.value
        }
        className="breeze-content"
      >
        {player() ? (
          <PracticePanel session={practiceSession} locale={() => language.value} />
        ) : tab.value === "diary" ? (
          <EmbeddedDiary session={diarySession} locale={() => language.value} />
        ) : tab.value === "routines" ? (
          <RoutinesPanel />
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
          />
        )}
      </div>
      {hideNavigation() ? undefined : (
        <BottomNav active={tab.value} locale={language.value} onSelect={navigate} />
      )}
      {fullscreen() ? undefined : <Guide locale={() => language.value} />}
      {floating() ? (
        <MiniPlayer locale={language.value} expand={expandPractice}>
          <PracticePanel session={practiceSession} locale={() => language.value} />
        </MiniPlayer>
      ) : undefined}
      <ReportDialog locale={() => language.value} />
      <BackupDialog locale={() => language.value} />
    </main>
  );
}

/** Desktop hosts and isolated input fixtures share the same close lifecycle. */
export function closeBreezeWindow(): boolean {
  diarySession.keepDraft();
  return tray.closeRequest();
}

export default (
  <window
    title="Inner Breeze"
    onCloseRequest={closeBreezeWindow}
    w={1120}
    h={800}
    bg={
      appearance.result.value.state === "ready"
        ? appearance.result.value.theme.colors.window
        : undefined
    }
  >
    <App />
  </window>
);

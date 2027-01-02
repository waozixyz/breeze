import { countUsage } from "../profile/usage-events";
// The shell state: the open tab, the shared Entity account scope and the
// Lumi guide progress kept in the app-scoped breeze document store.

import { parseJson, signal } from "ziran";
import { isObject } from "ziran/json/json";
import type { AccountScope } from "ziran/storage/accounts";
import { documents } from "ziran/storage/documents";
import type { HabitsModuleScope } from "waozi/habits/embedded";
import {
  accountLocal,
  accountOwner,
  accountSession,
  accountStatus,
  allowGuestDew,
  profile,
  startStandaloneAccounts
} from "waozi/entity/profile";
import {
  legacyLocalUser,
  legacyMigration,
  startLegacyImport
} from "../migration/legacy";
import type { LegacyProviders } from "../migration/legacy";
import { localDistribution } from "../profile/distribution";

import {
  practiceRunning,
  minimizePractice,
  miniPlayer,
  expandMiniPlayer
} from "waozi/practice/embedded";

// The tabs of the shell. Practice, Diary and Habits embed their published
// panels over one shared account.
export type Tab = "practice" | "diary" | "habits" | "profile";

export const tab = signal<Tab>("practice");

/** Switch the open tab; false keeps the current frame unchanged. */
export function selectTab(value: Tab): boolean {
  if (tab.value === value) {
    return false;
  }
  if (value === "practice" && miniPlayer.value) {
    expandMiniPlayer();
  } else if (tab.value === "practice" && practiceRunning() && !miniPlayer.value) {
    minimizePractice();
  }
  tab.value = value;
  return true;
}

// The Lumi guide: four steps, persisted in the breeze document store.
export const guideSteps = 4;

export interface GuideProgress {
  step: number;
  done: boolean;
}

export const guide = signal<GuideProgress>({ step: 0, done: false });
export const guideOpen = signal(false);
export const guideStoreFailed = signal(false);

const storage = documents("breeze");
let hasGuide = false;
let offeredGuide = false;

function validProgress(value: unknown): GuideProgress | undefined {
  if (!isObject(value) || value.version !== 1) {
    return undefined;
  }
  const step = value.step,
    done = value.done;
  if (
    typeof step !== "number" ||
    Math.floor(step) !== step ||
    step < 0 ||
    step >= guideSteps ||
    typeof done !== "boolean"
  ) {
    return undefined;
  }
  return { step: step, done: done };
}

function save(): void {
  const progress = guide.value;
  const result = storage.write(
    "guide",
    JSON.stringify({ version: 1, step: progress.step, done: progress.done })
  );
  if (result === undefined || result.failed()) {
    guideStoreFailed.value = true;
  }
}

function load(): void {
  if (storage.failed()) {
    guideStoreFailed.value = true;
    return;
  }
  const saved = storage.read("guide");
  if (saved.missing) {
    return;
  }
  if (!saved.ok) {
    guideStoreFailed.value = true;
    return;
  }
  const parsed = parseJson(saved.text);
  if (parsed.ok) {
    const progress = validProgress(parsed.value);
    if (progress !== undefined) {
      guide.value = progress;
      hasGuide = true;
    }
  }
}

/** Move the guide one step back; false stays on the first step. */
export function guideBack(): boolean {
  if (guide.value.step === 0) {
    return false;
  }
  guide.value = { step: guide.value.step - 1, done: guide.value.done };
  save();
  return true;
}

/** Advance the guide; the last step finishes the tour. */
export function guideNext(): boolean {
  if (guide.value.step + 1 >= guideSteps) {
    return guideFinish();
  }
  guide.value = { step: guide.value.step + 1, done: guide.value.done };
  save();
  return true;
}

/** Finish the tour; false when it already finished. */
export function guideFinish(): boolean {
  guideOpen.value = false;
  if (guide.value.done) {
    return false;
  }
  countUsage(guide.value.step + 1 >= guideSteps ? "guide_done" : "guide_skip");
  guide.value = { step: guide.value.step, done: true };
  save();
  return true;
}

// The shared account identity: every embedded panel receives this scope,
// derived from the Entity active account exactly like the standalone apps.
export function selectedScope(): AccountScope | undefined {
  if (accountStatus.value !== "ok" || accountOwner.value === "") {
    return undefined;
  }
  // Entity refreshes this signal on account changes, writes and peer polls.
  // Resolving the active node must not reopen the profile for every consumer.
  const value = profile.value;
  if (value.owner_id !== accountOwner.value) {
    return undefined;
  }
  const node = value.nodes[value.preferred];
  if (node === undefined || node === "") {
    return undefined;
  }
  return { owner: accountOwner.value, node: node };
}

let accounts: (() => boolean) | undefined,
  loaded = false,
  guestOffered = false;

export function habitsScope(): HabitsModuleScope | undefined {
  const session = accountSession();
  if (session === undefined || accountStatus.value !== "ok") {
    return undefined;
  }
  const scope = selectedScope();
  if (scope === undefined) {
    if (session.owner !== "" || legacyMigration.value === "loading") {
      return undefined;
    }
    const legacyUser = legacyLocalUser();
    return {
      owner: "",
      node: "",
      localUser: legacyUser === "" ? undefined : legacyUser,
      current: session.current,
      syncEnabled: false
    };
  }
  const account = session.store.read();
  if (!account.ok || account.keys?.accountId !== scope.owner) {
    return undefined;
  }
  return {
    owner: scope.owner,
    node: scope.node,
    keys: account.keys,
    current: session.current,
    syncEnabled: !accountLocal.value
  };
}

/** Buyers on Google Play need no account: a guest on the device holds their Dew.
    An account from the previous app is taken over first. */
function offerGuest(): void {
  const status = legacyMigration.value;
  if (!guestOffered && (status === "missing" || status === "done" || status === "partial")) {
    guestOffered = true;
    allowGuestDew(localDistribution().edition === "gplay");
  }
}

/** Connect the shared Entity account poll and the breeze document store,
    and return the shell frame driver. */
export function startBreeze(providers: LegacyProviders): () => boolean {
  if (accounts === undefined) {
    accounts = startStandaloneAccounts(undefined, undefined, undefined, "breeze");
  }
  const migrate = startLegacyImport(providers);
  return () => {
    const changed = accounts !== undefined ? accounts() : false;
    const migrated = migrate();
    offerGuest();
    if (!loaded && storage.ready()) {
      loaded = true;
      load();
      return true;
    }
    if (loaded && !offeredGuide && legacyMigration.value !== "loading") {
      offeredGuide = true;
      if (!hasGuide && legacyMigration.value !== "missing") {
        guide.value = { step: guideSteps - 1, done: true };
        save();
      }
      guideOpen.value = !guide.value.done;
      return true;
    }
    return changed || migrated;
  };
}

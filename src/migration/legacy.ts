import { parseJson, randomId, signal } from "ziran";
import { isHex } from "ziran/bytes/hex";
import { languageCodes } from "ziran/i18n/languages";
import { isObject } from "ziran/json/json";
import { validId } from "waozi/entity/inbe-cursor";
import { validate } from "ziran/mesh/keys";
import { nodeOrigin } from "ziran/mesh/origin";
import { generate, publicKey, sign, verify } from "ziran/mldsa44/keys";
import { documents } from "ziran/storage/documents";
import type { DocumentWrite } from "ziran/storage/documents";
import { now, today } from "ziran/time/time";
import { decodeSupplement, recoverSupplement, type Supplement } from "./supplement";
import {
  accountOwner,
  accountSession,
  accountStatus,
  migrateProfileLanguage,
  migrateProfileStyle,
  profile,
  refreshAccount
} from "waozi/entity/profile";
import type { LegacyHabitsBatch, LegacyHabitsScope } from "waozi/habits/legacy";
import type { RemoteWrite } from "ziran/sync/inbox";
import { importBatch } from "./batch";
import type { BatchOperation } from "./batch";
import {
  closeLegacyPhoto,
  openLegacyPhoto,
  readLegacyPhotoBatch,
  readLegacySource
} from "./source";
import {
  contains,
  isLegacyPreference,
  legacyBatchBytes,
  legacyRowBytes
} from "./records";
import type { LegacyOrigin, LegacyPractice, LegacyRecords } from "./records";

type Progress =
  | "loading"
  | "missing"
  | "waiting-account"
  | "waiting-practice"
  | "waiting-diary"
  | "waiting-habits"
  | "importing"
  | "partial"
  | "done"
  | "failed";
type ReceiptStatus = "pending" | "done" | "failed";
type LegacyReceipt = () => ReceiptStatus;
type TransferStatus = "pending" | "unavailable" | "done" | "partial";

export interface LegacyProviders {
  diary: (envelope: string) => string;
  practice: (envelope: string) => string;
  habits: (
    scope: LegacyHabitsScope,
    batch: LegacyHabitsBatch
  ) => { status: string; revision?: string };
}

interface HistoryImport {
  poll: () => ReceiptStatus | "unavailable";
  cancel: () => void;
}

const storage = documents("breeze");
const accountReceipt = "legacy-android-v1.account.json";
const supplementReceipt = "legacy-v1.settings.json";
const historyReceipt = "legacy-android-v1.history.json";
const awardsReceipt = "legacy-android-v2.profile-awards.json";
const alertsReceipt = "legacy-android-v1.practice-alerts.json";
const diaryReceipt = "legacy-v1.diary.json";
const habitsReceipt = "legacy-v1.habits.json";
const marker = '{"version":1}';
export const legacyMigration = signal<Progress>("loading");
let origin: LegacyOrigin | undefined;
let preferences: Record<string, string> | undefined;
let supplement: Supplement | undefined;
let languageSettled = false;
let styleSettled = false;

export function legacyLocalUser(): string {
  return accountStatus.value === "ok" &&
    accountOwner.value === "" &&
    origin?.owner === ""
    ? origin.user
    : "";
}

export function legacySetting(name: string): string | undefined {
  const source = origin;
  if (
    source === undefined ||
    accountStatus.value !== "ok" ||
    source.owner !== accountOwner.value
  ) {
    return undefined;
  }
  // Settings are read while animating. The account poll already tracks node
  // changes. Import writes still recheck the durable origin before committing.
  const current = profile.value;
  if (
    source.owner !== "" &&
    (current.owner_id !== source.owner ||
      source.node === "" ||
      current.nodes[current.preferred] !== source.node)
  ) {
    return undefined;
  }
  return preferences?.["$" + name] ?? supplement?.settings[name];
}

const practiceKeys: Record<string, string> = {
  play_in_background: "play_in_background",
  picture_in_picture: "picture_in_picture",
  whm_rounds: "max_rounds",
  whm_breaths: "max_breaths",
  whm_speed: "speed",
  whm_pause: "pause_seconds",
  whm_progressive: "progressive_speed",
  whm_start_speed: "progressive_start_speed",
  whm_in_out: "breath_animation",
  whm_double_tap: "double_tap_to_breathe",
  patterns_preset: "patterns_preset",
  patterns_custom_0: "patterns_custom_in",
  patterns_custom_1: "patterns_custom_hold_in",
  patterns_custom_2: "patterns_custom_exhale",
  patterns_custom_3: "patterns_custom_hold_out",
  patterns_minutes: "patterns_duration_minutes",
  meditation_overtime: "meditation_overtime_enabled",
  meditation_extend: "meditation_show_extend_controls",
  meditation_bell: "meditation_interval_bell",
  sun_rounds: "sun_salutation_repetitions",
  sun_start: "sun_salutation_start_seconds",
  sun_end: "sun_salutation_end_seconds",
  taichi_view: "tai_chi_view",
  taichi_item: "tai_chi_item",
  taichi_progress: "tai_chi_progress",
  astral_practice: "astral_projection_exercise",
  exercise_type: "exercise_type",
  workout_routine: "workout_routine",
  sound_volume: "sound_volume",
  music_volume: "music_volume",
  practice_music_mask: "practice_music_mask",
  practice_music_track_wim_hof: "practice_music_track_wim_hof",
  practice_music_track_meditation: "practice_music_track_meditation",
  practice_music_track_sun_salutation: "practice_music_track_sun_salutation",
  practice_music_track_tai_chi: "practice_music_track_tai_chi",
  practice_music_track_3: "practice_music_track_3",
  practice_music_track_5: "practice_music_track_5",
  practice_music_track_6: "practice_music_track_6",
  voice_narration_enabled: "voice_narration_enabled"
};
const narrationLanguages: Record<string, string> = {
  voice_language_sunsalutation: "sun_salutation_narration_language",
  voice_language_taichi: "tai_chi_narration_language",
  voice_language_astral_projection: "astral_projection_narration_language"
};
const meditationPresets: Record<string, string> = {
  "0": "5",
  "1": "15",
  "2": "30",
  "3": "60",
  "4": "120"
};

export function legacyPracticeSetting(name: string): string | undefined {
  const narrationLanguage = narrationLanguages[name];
  if (narrationLanguage !== undefined) {
    const saved = legacySetting(narrationLanguage);
    if (saved === undefined || saved === "") {
      return undefined;
    }
    return contains(languageCodes, saved) ? saved : "en";
  }
  if (name === "voice_sunsalutation" || name === "voice_taichi") {
    const sun = name === "voice_sunsalutation";
    const voice = legacySetting(sun ? "sun_salutation_voice" : "tai_chi_voice");
    if (voice === "1" || voice === "0") {
      return voice === "1" ? "male" : "";
    }
    const character = legacyPracticeSetting(sun ? "sun_character" : "taichi_character");
    return character === undefined ? undefined : character === "1" ? "male" : "";
  }
  if (name === "whm_reminder") {
    const halfMinute = legacySetting("retention_marker_enabled");
    const minute = legacySetting("minute_bell_enabled");
    if (halfMinute === "1") {
      return "30";
    }
    if (minute === "1") {
      return "60";
    }
    return halfMinute === "0" || minute === "0" ? "0" : undefined;
  }
  if (name === "meditation_minutes") {
    const mode = legacySetting("meditation_duration_mode");
    if (mode === undefined) {
      return undefined;
    }
    return mode === "5"
      ? legacySetting("meditation_custom_minutes")
      : meditationPresets[mode];
  }
  if (name === "sun_character") {
    const value = legacySetting("sun_salutation_character");
    if (
      value === undefined ||
      legacySetting("sun_salutation_flat_characters") === "1"
    ) {
      return value;
    }
    if (value === "0" || value === "1") {
      return "0";
    }
    return value === "2" || value === "3" ? "1" : undefined;
  }
  if (name === "taichi_character") {
    const value = legacySetting("tai_chi_character");
    if (value === "2" || value === "3") {
      return value === "2" ? "0" : "1";
    }
    return value === "0" || value === "1" ? value : undefined;
  }
  const previous = practiceKeys[name];
  const saved = previous === undefined ? undefined : legacySetting(previous);
  // Only the audio importer can map a custom slot. Its old number might now
  // point to a different recording, including while the migration is retrying.
  if (name.startsWith("practice_music_track_") && Number(saved) >= 3) return "-1";
  return saved;
}

export function applyLegacyLanguage(): void {
  const code = legacySetting("language");
  if (languageSettled || code === undefined || !contains(languageCodes, code)) {
    return;
  }
  const session = accountSession();
  if (session === undefined) {
    return;
  }
  const selected = session.store.profile(session.owner).read();
  if (!selected.ok) {
    return;
  }
  if (selected.value.language !== "" || selected.value.language_changed !== 0) {
    languageSettled = true;
    return;
  }
  const result = migrateProfileLanguage(code);
  languageSettled = result === "ok" || result === "kept";
}

export function applyLegacyStyle(): void {
  const mode = styleSettled ? undefined : legacySetting("theme_mode");
  if (mode === undefined) {
    return;
  }
  const theme = mode === "1" || mode === "2" ? Number(mode) : 0;
  // The size was kept in tenths: 10 is 100%.
  const scale = Number(legacySetting("ui_scale") ?? "10") * 10;
  styleSettled = migrateProfileStyle(theme, scale > 0 ? Math.round(scale) : 100);
}

export function legacyDisplayLanguage(): string {
  const saved = legacySetting("language");
  if (saved === undefined || !contains(languageCodes, saved)) {
    return "";
  }
  const account = accountSession();
  if (account === undefined) {
    return "";
  }
  const profile = account.store.profile(account.owner).read();
  if (!profile.ok) {
    return "";
  }
  return profile.value.language === "" && profile.value.language_changed === 0
    ? saved
    : profile.value.language;
}

function currentOrigin(scope: LegacyOrigin): boolean {
  if (accountStatus.value !== "ok" || accountOwner.value !== scope.owner) {
    return false;
  }
  if (scope.owner === "") {
    return true;
  }
  const session = accountSession();
  if (session === undefined || scope.node === "") {
    return false;
  }
  const selected = session.store.profile(scope.owner).read();
  return selected.ok && selected.value.nodes[selected.value.preferred] === scope.node;
}

export function legacySupplement(): Supplement | undefined {
  return supplement && currentOrigin(supplement) ? supplement : undefined;
}

function storeOnce(name: string, text: string): LegacyReceipt {
  const previous = storage.read(name);
  if (!previous.ok) {
    return () => "failed";
  }
  if (!previous.missing) {
    return () => (previous.text === text ? "done" : "failed");
  }
  const write = storage.writeIf(name, text, { missing: true });
  return () => {
    if (write === undefined || write.failed()) {
      return "failed";
    }
    if (write.conflict()) {
      const settled = storage.read(name);
      return settled.ok && !settled.missing && settled.text === text
        ? "done"
        : "failed";
    }
    return write.done() ? "done" : "pending";
  };
}

function loadHistoryReceipt(text: string): boolean {
  const parsed = parseJson(text);
  if (!parsed.ok || !isObject(parsed.value)) {
    return false;
  }
  const row = parsed.value;
  const { user, owner, node, syncEnabled, settings } = row;
  if (
    row.version !== 1 ||
    typeof user !== "string" ||
    !validId(user) ||
    typeof owner !== "string" ||
    typeof node !== "string" ||
    (owner === ""
      ? node !== ""
      : !isHex(owner, 64) || node === "" || nodeOrigin(node) !== node) ||
    typeof syncEnabled !== "boolean" ||
    !isObject(settings)
  ) {
    return false;
  }
  const values: Record<string, string> = {};
  const names = Object.keys(settings);
  for (let index = 0; index < names.length; index++) {
    const name = names[index];
    const value = settings[name];
    if (!isLegacyPreference(name) || typeof value !== "string" || value.length > 8192) {
      return false;
    }
    values["$" + name] = value;
  }
  origin = { user, owner, node, syncEnabled };
  preferences = values;
  return true;
}

function restoreAccount(source: LegacyRecords): LegacyReceipt {
  const { owner, node, syncEnabled } = source.practice;
  const keys = source.keys;
  source.keys = undefined;
  const session = accountSession();
  if (
    session === undefined ||
    session.owner !== "" ||
    keys === undefined ||
    node === "" ||
    !syncEnabled
  ) {
    // Entity selection starts online sync. Retain disabled or signed-out legacy
    // credentials in the original database until the owner signs in explicitly.
    return storeOnce(accountReceipt, marker);
  }
  const verified = validate(keys, { generate, publicKey, sign, verify });
  if (!verified.ok || verified.keys.accountId !== owner) {
    // A damaged backup key must not prevent an explicit sign-in to the
    // verified owner and node from enabling its history import.
    return storeOnce(accountReceipt, marker);
  }
  const target = session.store.profile(owner);
  const stored = target.read();
  if (!stored.ok) {
    return () => "failed";
  }
  let profile: DocumentWrite | undefined;
  if (stored.missing) {
    stored.value.nodes = source.nodes;
    stored.value.preferred = 0;
    const savedLanguage = source.practice.settings.language;
    if (savedLanguage !== undefined && contains(languageCodes, savedLanguage)) {
      stored.value.language = savedLanguage;
      stored.value.language_changed = 1;
    }
    const write = target.write(stored.value, stored.version);
    if (!write.ok) {
      return () => "failed";
    }
    profile = write.write;
  }
  let operation: (() => { ok: boolean } | undefined) | undefined;
  let receipt: LegacyReceipt | undefined;
  function settle(state: { ok: boolean } | undefined): ReceiptStatus {
    if (state === undefined) {
      return "pending";
    }
    if (!state.ok) {
      return "failed";
    }
    refreshAccount();
    const saved = storeOnce(accountReceipt, marker);
    receipt = saved;
    return saved();
  }
  return () => {
    if (receipt !== undefined) {
      return receipt();
    }
    if (profile !== undefined) {
      if (profile.failed() || profile.conflict()) {
        return "failed";
      }
      if (!profile.done()) {
        return "pending";
      }
    }
    if (operation !== undefined) {
      return settle(operation());
    }
    if (!session.current()) {
      return "failed";
    }
    const selected = session.store.select(verified.keys, {
      expectedOwner: "",
      keepProfile: false,
      created: false
    });
    operation = selected.poll;
    return settle(selected.poll());
  };
}

function restoreDiary(
  data: LegacyOrigin,
  diary: LegacyRecords["diary"],
  send: LegacyProviders["diary"]
): () => TransferStatus {
  let transfer: HistoryImport | undefined;
  let receipt: LegacyReceipt | undefined;
  let nextAttempt = 0;
  let metadata = diary.rows.length === 0;
  let entityMetadata = diary.entityRows.length === 0;
  let partial = diary.partial;
  let photoIndex = 0;
  let offset = 0;
  let open = false;
  let batch: RemoteWrite[] = [];
  const copied: Record<string, boolean> = {};
  const missing: Record<string, boolean> = {};
  let missingCount = 0;
  const scope = {
    owner: data.owner,
    node: data.node,
    localUser: data.owner === "" ? data.user : undefined
  };
  function advancePhoto(): void {
    closeLegacyPhoto();
    photoIndex++;
    offset = 0;
    open = false;
  }
  return () => {
    if (!currentOrigin(data)) {
      transfer?.cancel();
      transfer = undefined;
      closeLegacyPhoto();
      open = false;
      return "pending";
    }
    if (now() < nextAttempt) {
      return "unavailable";
    }
    const photo = diary.photos[photoIndex];
    if (metadata && entityMetadata && photo !== undefined && transfer === undefined) {
      if (!open) {
        if (copied[photo.hash]) {
          advancePhoto();
          return "pending";
        }
        const status = openLegacyPhoto(data.user, photo);
        if (status !== "ready") {
          if ((status !== "missing" || !photo.remote) && !missing[photo.hash]) {
            missing[photo.hash] = true;
            missingCount++;
          }
          advancePhoto();
          return "pending";
        }
        open = true;
      }
      batch = readLegacyPhotoBatch(photo, offset);
      if (batch.length === 0) {
        partial = true;
        advancePhoto();
        return "pending";
      }
    }
    if (!metadata || !entityMetadata || photo !== undefined) {
      const rows = !metadata ? diary.rows : !entityMetadata ? diary.entityRows : batch;
      const importing =
        transfer ??
        mergeBatches(rows, (values) => {
          const id = "breeze-legacy-" + randomId();
          const syncEnabled = !metadata && data.owner !== "" && data.syncEnabled;
          return importBatch(
            send,
            JSON.stringify({
              endpoint: "diary.v1.import",
              scope,
              request: JSON.stringify({ id, rows: values, syncEnabled })
            }),
            JSON.stringify({
              endpoint: "diary.v1.import-result",
              scope,
              request: JSON.stringify({ id })
            })
          );
        });
      transfer = importing;
      const imported = importing.poll();
      if (imported === "unavailable") {
        nextAttempt = now() + 3;
        return "unavailable";
      }
      if (imported === "pending") {
        return "pending";
      }
      transfer = undefined;
      if (imported === "failed") {
        closeLegacyPhoto();
        return "partial";
      }
      if (!metadata) {
        metadata = true;
      } else if (!entityMetadata) {
        entityMetadata = true;
      } else if (photo !== undefined) {
        offset += batch.length;
        if (offset * 1024 >= photo.size) {
          copied[photo.hash] = true;
          if (missing[photo.hash]) {
            missing[photo.hash] = false;
            missingCount--;
          }
          advancePhoto();
        }
      }
      return "pending";
    }
    if (partial || missingCount !== 0) {
      return "partial";
    }
    const saved = receipt ?? storeOnce(diaryReceipt, marker);
    receipt = saved;
    const written = saved();
    return written === "done" ? "done" : written === "pending" ? "pending" : "partial";
  };
}

function restoreHabits(
  data: LegacyOrigin,
  batches: LegacyHabitsBatch[] | undefined,
  importBatch: LegacyProviders["habits"]
): () => TransferStatus {
  const scope = {
    owner: data.owner,
    node: data.node,
    localUser: data.owner === "" ? data.user : undefined
  };
  let offset = 0;
  let nextAttempt = 0;
  let receipt: LegacyReceipt | undefined;
  return () => {
    if (batches === undefined) {
      return "partial";
    }
    if (!currentOrigin(data)) {
      return "pending";
    }
    if (now() < nextAttempt) {
      return "unavailable";
    }
    const batch = batches[offset];
    if (batch !== undefined) {
      const result = importBatch(scope, batch);
      if (result.status === "pending" || result.status === "conflict") {
        return "pending";
      }
      if (result.status === "unavailable") {
        nextAttempt = now() + 3;
        return "unavailable";
      }
      if (result.status !== "ok" || result.revision !== batch.id) {
        return "partial";
      }
      offset++;
      return "pending";
    }
    const saved = receipt ?? storeOnce(habitsReceipt, marker);
    receipt = saved;
    const written = saved();
    return written === "done" ? "done" : written === "pending" ? "pending" : "partial";
  };
}

// Drive migration before publishing the Practice panel's account scope. The
// provider owns the write receipt and merges against its current durable rows.
export function startLegacyImport(providers: LegacyProviders): () => boolean {
  let extra: Supplement | undefined;
  let writingExtra: LegacyReceipt | undefined;
  let extraStatus: ReceiptStatus = "pending";
  function supplementFrame(scope: LegacyOrigin): ReceiptStatus {
    if (!writingExtra) {
      const previous = storage.read(supplementReceipt);
      if (!previous.ok) return "failed";
      if (!previous.missing) {
        supplement = decodeSupplement(previous.text, scope);
        return supplement ? "done" : "failed";
      }
      const found = recoverSupplement(scope, today());
      if (found === "missing") return "done";
      if (!found || !currentOrigin(scope)) return "failed";
      extra = found;
      writingExtra = storeOnce(supplementReceipt, JSON.stringify(found));
    }
    const outcome = writingExtra();
    if (outcome === "done") supplement = extra;
    return outcome;
  }
  let source: LegacyRecords | undefined;
  let account: LegacyReceipt | undefined;
  let history: HistoryImport | undefined;
  let finish: LegacyReceipt | undefined;
  let nextAttempt = 0;
  let historySaved = false;
  let historyMerged = false;
  let finishAwards: LegacyReceipt | undefined;
  let awardsSaved = false;
  let alertsSaved = false;
  let finishAlerts: LegacyReceipt | undefined;
  let supportsAlerts = false;
  let diaryImport: (() => TransferStatus) | undefined;
  let habitsImport: (() => TransferStatus) | undefined;
  let diaryStatus: TransferStatus = "done";
  let habitsStatus: TransferStatus = "done";
  let practiceStatus: Progress = "loading";

  function update(status: Progress): boolean {
    if (practiceStatus === status) {
      return false;
    }
    if (status === "done" || status === "partial" || status === "failed") {
      history?.cancel();
      history = undefined;
      source = undefined;
      account = undefined;
      finish = undefined;
      finishAwards = undefined;
      finishAlerts = undefined;
    }
    practiceStatus = status;
    return true;
  }

  function load(): LegacyRecords | undefined {
    const previous = storage.read(historyReceipt);
    if (!previous.ok) {
      update("failed");
      return;
    }
    historySaved = !previous.missing;
    if (historySaved && !loadHistoryReceipt(previous.text)) {
      update("failed");
      return;
    }
    const awardImport = storage.read(awardsReceipt);
    const alertsImport = storage.read(alertsReceipt);
    const savedDiary = storage.read(diaryReceipt);
    const savedHabits = storage.read(habitsReceipt);
    if (
      !awardImport.ok ||
      (!awardImport.missing && awardImport.text !== marker) ||
      !alertsImport.ok ||
      (!alertsImport.missing && alertsImport.text !== marker) ||
      !savedDiary.ok ||
      (!savedDiary.missing && savedDiary.text !== marker) ||
      !savedHabits.ok ||
      (!savedHabits.missing && savedHabits.text !== marker)
    ) {
      update("failed");
      return;
    }
    awardsSaved = !awardImport.missing;
    alertsSaved = !alertsImport.missing;
    if (
      historySaved &&
      awardsSaved &&
      alertsSaved &&
      !savedDiary.missing &&
      !savedHabits.missing
    ) {
      update("done");
      return;
    }
    const loaded = readLegacySource();
    if (loaded.status !== "ready") {
      update(historySaved && loaded.status === "missing" ? "partial" : loaded.status);
      return;
    }
    const { user, owner, node, syncEnabled, settings } = loaded.records.practice;
    const scope = { user, owner, node, syncEnabled };
    if (historySaved) {
      if (
        origin === undefined ||
        origin.user !== user ||
        origin.owner !== owner ||
        origin.node !== node ||
        origin.syncEnabled !== syncEnabled
      ) {
        update("partial");
        return;
      }
      // The original receipt already covers sessions, settings and identity.
      loaded.records.practice.rows = [];
      loaded.records.practice.partial = false;
      loaded.records.keys = undefined;
    } else {
      origin = scope;
      const values: Record<string, string> = {};
      const names = Object.keys(settings);
      for (let index = 0; index < names.length; index++) {
        values["$" + names[index]] = settings[names[index]];
      }
      preferences = values;
    }
    if (savedDiary.missing) {
      diaryImport = restoreDiary(scope, loaded.records.diary, providers.diary);
    }
    if (savedHabits.missing) {
      habitsImport = restoreHabits(scope, loaded.habits, providers.habits);
    }
    return loaded.records;
  }

  function accountImport(records: LegacyRecords): LegacyReceipt {
    const saved = storage.read(accountReceipt);
    if (!saved.ok || (!saved.missing && saved.text !== marker)) {
      return () => "failed";
    }
    return saved.missing ? restoreAccount(records) : () => "done";
  }

  function practiceFrame(): boolean {
    const status = practiceStatus;
    if (
      status === "done" ||
      status === "missing" ||
      status === "failed" ||
      status === "partial"
    ) {
      return false;
    }
    if (storage.failed()) {
      return update("failed");
    }
    if (!storage.ready() || accountStatus.value !== "ok") {
      return false;
    }
    const records = source ?? load();
    if (records === undefined) {
      return practiceStatus !== status;
    }
    source = records;
    if (!historySaved) {
      const accountWrite = account ?? accountImport(records);
      account = accountWrite;
      records.keys = undefined;
      const identity = accountWrite();
      if (identity === "pending") {
        return update("importing");
      }
      if (identity === "failed") {
        return update("failed");
      }
    }
    const data = records.practice;
    if (!currentOrigin(data)) {
      history?.cancel();
      history = undefined;
      supportsAlerts = false;
      return update("waiting-account");
    }
    if (now() < nextAttempt) {
      return update("waiting-practice");
    }
    if (!historySaved && !historyMerged) {
      const importHistory =
        history ?? mergeHistory(providers.practice, data, data.rows);
      history = importHistory;
      const merged = importHistory.poll();
      if (merged === "unavailable") {
        nextAttempt = now() + 3;
        return update("waiting-practice");
      }
      if (merged === "pending" || merged === "failed") {
        return update(merged === "pending" ? "importing" : "failed");
      }
      historyMerged = true;
      history = undefined;
    }
    if (!historySaved && !data.partial) {
      const writtenHistory =
        finish ??
        storeOnce(
          historyReceipt,
          JSON.stringify({
            version: 1,
            user: data.user,
            owner: data.owner,
            node: data.node,
            syncEnabled: data.syncEnabled,
            settings: data.settings
          })
        );
      finish = writtenHistory;
      const written = writtenHistory();
      if (written !== "done") {
        return update(written === "pending" ? "importing" : "failed");
      }
      historySaved = true;
    }
    if (!awardsSaved && data.awards.length > 0) {
      const importAwards =
        history ?? mergeHistory(providers.practice, data, data.awards);
      history = importAwards;
      const merged = importAwards.poll();
      if (merged === "unavailable") {
        nextAttempt = now() + 3;
        return update("waiting-practice");
      }
      if (merged === "pending" || merged === "failed") {
        return update(merged === "pending" ? "importing" : "partial");
      }
    }
    if (data.partial || data.partialAwards) {
      return update("partial");
    }
    if (!awardsSaved) {
      const durableAwards = finishAwards ?? storeOnce(awardsReceipt, marker);
      finishAwards = durableAwards;
      const written = durableAwards();
      if (written !== "done") {
        return update(written === "pending" ? "importing" : "failed");
      }
      awardsSaved = true;
      history = undefined;
    }
    if (alertsSaved) {
      return update("done");
    }
    if (data.partialAlerts) {
      return update("partial");
    }
    if (data.alerts !== undefined) {
      if (!supportsAlerts) {
        const parsed = parseJson(
          providers.practice(
            JSON.stringify({
              endpoint: "practice.v1.achievement-alerts",
              scope: {
                owner: data.owner,
                node: data.node,
                localUser: data.owner === "" ? data.user : undefined
              },
              request: "{}"
            })
          )
        );
        const response = parsed.ok ? parsed.value : undefined;
        if (isObject(response) && response.status === "pending") {
          return update("importing");
        }
        if (isObject(response) && response.status === "unavailable") {
          nextAttempt = now() + 3;
          return update("waiting-practice");
        }
        if (
          !isObject(response) ||
          response.status !== "ok" ||
          !isObject(response.data) ||
          typeof response.data.enabled !== "boolean"
        ) {
          return update("partial");
        }
        supportsAlerts = true;
      }
      const preferences =
        history ?? mergeHistory(providers.practice, data, [data.alerts]);
      history = preferences;
      const merged = preferences.poll();
      if (merged === "unavailable") {
        nextAttempt = now() + 3;
        return update("waiting-practice");
      }
      if (merged !== "done") {
        return update(merged === "pending" ? "importing" : "partial");
      }
    }
    const durableAlerts = finishAlerts ?? storeOnce(alertsReceipt, marker);
    finishAlerts = durableAlerts;
    const written = durableAlerts();
    return update(
      written === "done" ? "done" : written === "pending" ? "importing" : "failed"
    );
  }

  return () => {
    practiceFrame();
    const importing = diaryImport;
    if (importing !== undefined) {
      diaryStatus = importing();
      if (diaryStatus === "done" || diaryStatus === "partial") {
        diaryImport = undefined;
      }
    }
    const importingHabits = habitsImport;
    if (importingHabits !== undefined) {
      habitsStatus = importingHabits();
      if (habitsStatus === "done" || habitsStatus === "partial") {
        habitsImport = undefined;
      }
    }
    let status: Progress = practiceStatus;
    if (status === "done") {
      if (diaryStatus === "unavailable") {
        status = "waiting-diary";
      } else if (habitsStatus === "unavailable") {
        status = "waiting-habits";
      } else if (diaryStatus === "pending" || habitsStatus === "pending") {
        status = "importing";
      } else if (diaryStatus === "partial" || habitsStatus === "partial") {
        status = "partial";
      }
    }
    // This runs for both the first upgrade and installations with every v1
    // receipt. Never open another user's snapshot to fill a missing receipt.
    if (status === "done" && origin && extraStatus !== "done") {
      if (extraStatus === "pending" && currentOrigin(origin)) {
        extraStatus = supplementFrame(origin);
        if (extraStatus === "pending") status = "importing";
      }
      if (extraStatus === "failed") status = "partial";
    }
    if (legacyMigration.value === status) {
      return false;
    }
    legacyMigration.value = status;
    return true;
  };
}

function mergeHistory(
  send: LegacyProviders["practice"],
  source: LegacyPractice,
  input: LegacyPractice["rows"]
): HistoryImport {
  return mergeBatches(input, (rows) => {
    const id = "legacy-" + randomId();
    return importBatch(
      send,
      JSON.stringify({
        endpoint: "practice.v1.import",
        request: JSON.stringify({
          id,
          user: source.user,
          owner: source.owner,
          node: source.node,
          syncEnabled: source.syncEnabled,
          partial: source.partial,
          rows
        })
      }),
      JSON.stringify({
        endpoint: "practice.v1.import-result",
        request: JSON.stringify({ id })
      })
    );
  });
}

function mergeBatches(
  input: RemoteWrite[],
  submit: (rows: RemoteWrite[]) => BatchOperation
): HistoryImport {
  let offset = 0;
  let batchLength = 0;
  let change: BatchOperation | undefined;
  let complete = input.length === 0;
  function startBatch(): BatchOperation {
    const rows: RemoteWrite[] = [];
    const end = Math.min(offset + 16, input.length);
    let bytes = 0;
    for (let index = offset; index < end; index++) {
      const row = input[index];
      bytes += legacyRowBytes(row);
      if (bytes > legacyBatchBytes) {
        break;
      }
      rows.push(row);
    }
    batchLength = rows.length;
    return submit(rows);
  }
  return {
    cancel: () => change?.cancel(),
    poll: () => {
      if (complete) {
        return "done";
      }
      const active = change ?? startBatch();
      change = active;
      const receipt = active.poll();
      if (receipt === "pending") {
        return "pending";
      }
      if (receipt === "retry") {
        change = undefined;
        return "unavailable";
      }
      if (receipt === "unavailable") {
        return "unavailable";
      }
      change = undefined;
      if (receipt !== "ok") {
        return "failed";
      }
      offset += batchLength;
      complete = offset >= input.length;
      return complete ? "done" : "pending";
    }
  };
}

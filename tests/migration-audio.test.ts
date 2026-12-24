import { print } from "ziran";
import type { LoadedSound, SoundLoad } from "ziran/audio/audio";
import type { PlacedSound, PlacedTrack } from "waozi/practice/backup";
import {
  migrateLegacyAudio,
  type LegacyAudioAccess,
  type LegacyAudioFile
} from "../src/migration/audio-plan";

function check(value: boolean, label: string): void {
  if (!value) throw label;
}

const sound = { __ziranAudioSound: 1 } as LoadedSound;
const root = {
  music: "/data/ziran/libraries/practice-music",
  sounds: "/data/ziran/libraries/practice-sounds"
};

interface Fixture {
  scope: string | undefined;
  settings: Record<string, string>;
  files: Record<"music" | "sounds", LegacyAudioFile[]>;
  hashes: Record<string, string | undefined>;
  copies: Record<string, string | undefined>;
  validations: Record<string, ("pending" | "ready" | "failed")[]>;
  failSounds: boolean;
}

function harness(fix: Partial<Fixture> = {}) {
  const state: Fixture = {
    scope: "account-one",
    settings: {},
    files: { music: [], sounds: [] },
    hashes: {},
    copies: {},
    validations: {},
    failSounds: false,
    ...fix
  };
  const current = state;
  const copied: string[] = [];
  const cancelled: string[] = [];
  const choices: Record<string, number> = {};
  const music: PlacedTrack[] = [];
  const stagedMusic: PlacedTrack[] = [];
  const musicMeta = new Map<number, { size: number; hash: string }>();
  const musicTitles = new Map<number, string>();
  const musicFiles = new Map<string, number>();
  const sounds: PlacedSound[] = [];
  const stagedSounds: PlacedSound[] = [];
  const soundMeta = new Map<number, { size: number; hash: string }>();
  const soundTitles = new Map<number, string>();
  const soundFiles = new Map<string, number>();
  const droppedTracks: PlacedTrack[] = [];
  const droppedSounds: PlacedSound[] = [];
  const copyByFile = new Map<string, string>();
  let publishedSounds = 0;
  let publishedTracks = 0;

  function freeSlot(first: number, last: number, taken: number[]): number {
    for (let slot = first; slot <= last; slot++) {
      if (!taken.includes(slot)) return slot;
    }
    return first;
  }

  const access: LegacyAudioAccess = {
    scope: () => current.scope,
    setting: (name) => state.settings[name],
    cue: (name) => state.settings[name],
    practiceTrack: (key) => state.settings["practice_music_track_" + key],
    list: (kind) => state.files[kind],
    hash: (kind, name) => state.hashes[kind + "/" + name],
    copy: (kind, name, library, file) => {
      const wanted = state.hashes[kind + "/" + name];
      const answer = name in state.copies ? state.copies[name] : wanted;
      if (answer === undefined) return undefined;
      copied.push(library + "/" + file);
      copyByFile.set(file, answer);
      return answer;
    },
    validate: (kind, item) => {
      const values = state.validations[kind + "/" + item.title] ?? ["ready"];
      return {
        poll: () => {
          const answer = values.length > 1 ? values.shift()! : values[0];
          return answer === "ready"
            ? { state: "ready", sound }
            : answer === "pending"
              ? { state: "pending" }
              : { state: "failed" };
        },
        cancel: () => cancelled.push(item.title)
      };
    },
    placeTrack: (title, size, taken, same, unpack) => {
      if (current.scope === undefined || !title || size <= 0) return undefined;
      for (const item of music) {
        const saved = musicMeta.get(item.slot);
        if (item.title === title && saved !== undefined && saved.size === size && same(saved.hash)) {
          return { slot: item.slot, title };
        }
      }
      let slot = 3;
      while (slot <= 18 && (musicTitles.has(slot) || taken.includes(slot))) slot++;
      if (slot > 18) return undefined;
      const file = "account-one-" + slot;
      try {
        unpack(root.music, file);
      } catch (error) {
        musicFiles.delete(file);
        throw error;
      }
      musicFiles.set(file, size);
      const item: PlacedTrack = { slot, title, added: file };
      musicMeta.set(item.slot, {
        size,
        hash: copyByFile.get(file) ?? "x"
      });
      stagedMusic.push(item);
      return item;
    },
    placeSound: (title, size, taken, same, unpack) => {
      if (current.scope === undefined || !title || size <= 0) return undefined;
      for (const item of sounds) {
        const saved = soundMeta.get(item.slot);
        if (item.title === title && saved !== undefined && saved.size === size && same(saved.hash)) {
          return { slot: item.slot, title, scope: current.scope, cues: [] };
        }
      }
      let slot = freeSlot(1, 8, taken);
      while (slot <= 8 && soundTitles.has(slot)) slot = freeSlot(slot + 1, 8, taken);
      if (slot > 8) return undefined;
      const file = "account-one-" + slot;
      try {
        unpack(root.sounds, file);
      } catch (error) {
        soundFiles.delete(file);
        throw error;
      }
      soundFiles.set(file, size);
      const item: PlacedSound = {
        slot,
        title,
        added: file,
        scope: current.scope,
        cues: []
      };
      soundMeta.set(item.slot, {
        size,
        hash: copyByFile.get(file) ?? "x"
      });
      stagedSounds.push(item);
      return item;
    },
    release: () => undefined,
    publishTracks: (items) => {
      for (const item of items) {
        if (item.added === undefined) continue;
        musicTitles.set(item.slot, item.title);
        const at = stagedMusic.indexOf(item);
        if (at >= 0) {
          stagedMusic.splice(at, 1);
          music.push(item);
          publishedTracks++;
        }
      }
    },
    publishSounds: (items) => {
      if (current.failSounds) return false;
      for (const item of items) {
        soundTitles.set(item.slot, item.title);
        const at = stagedSounds.indexOf(item);
        if (at >= 0) {
          stagedSounds.splice(at, 1);
          sounds.push(item);
          publishedSounds++;
        }
      }
      return true;
    },
    dropTracks: (items) => {
      for (const item of items) {
        droppedTracks.push(item);
        const at = stagedMusic.indexOf(item);
        if (at >= 0) {
          stagedMusic.splice(at, 1);
          if (item.added) musicFiles.delete(item.added);
        }
      }
    },
    dropSounds: (items) => {
      for (const item of items) {
        droppedSounds.push(item);
        const at = stagedSounds.indexOf(item);
        if (at >= 0) {
          stagedSounds.splice(at, 1);
          if (item.added) soundFiles.delete(item.added);
        }
      }
    },
    chooseMusic: (practice, track) => {
      choices[practice] = track;
    }
  };

  return {
    access,
    state,
    choices,
    sounds,
    copied,
    cancelled,
    musicTitles,
    soundTitles,
    stagedMusic,
    stagedSounds,
    droppedTracks,
    droppedSounds,
    get publishedSounds() {
      return publishedSounds;
    },
    get publishedTracks() {
      return publishedTracks;
    }
  };
}

function run(fix: ReturnType<typeof harness>) {
  const migration = migrateLegacyAudio(fix.access);
  for (let frames = 0; frames < 100; frames++) {
    const answer = migration.step();
    if (answer !== "working") return { answer, migration };
  }
  throw "migration did not settle";
}

function titleFor(titles: Map<number, string>, slot: number): string | undefined {
  return titles.get(slot);
}

function happy(): ReturnType<typeof harness> {
  const fix = harness({
    settings: {
      audio_custom_music_count: "2",
      audio_custom_music_0_path: "old/deep/custom-01.wav",
      audio_custom_music_0_title: "Calm",
      audio_custom_music_1_path: "custom-02.ogg",
      audio_custom_sound_count: "1",
      audio_custom_sound_0_title: "Custom cue",
      audio_cue_breath_in: "1",
      audio_cue_breath_out: "1",
      audio_cue_bell: "1",
      practice_music_track_wim_hof: "3",
      practice_music_track_meditation: "0",
      practice_music_track_sun_salutation: "4",
      practice_music_track_6: "7"
    },
    files: {
      music: [
        { name: "custom-01.wav", size: 100 },
        { name: "custom-02.ogg", size: 200 }
      ],
      sounds: [{ name: "custom-01.wav", size: 10 }]
    },
    hashes: {
      "music/custom-01.wav": "a".repeat(64),
      "music/custom-02.ogg": "b".repeat(64),
      "sounds/custom-01.wav": "c".repeat(64)
    },
    validations: {
      "music/Calm": ["pending", "ready"],
      "music/custom-02": ["ready"],
      "sounds/Custom cue": ["pending", "ready"]
    }
  });
  return fix;
}

function testHappy(): void {
  const fix = happy();
  const { answer, migration } = run(fix);
  check(answer === "done", "happy done");
  check(
    JSON.stringify(migration.taken()) === '{"tracks":2,"sounds":1,"skipped":0}',
    "happy counts: " + JSON.stringify(migration.taken())
  );
  check(fix.publishedTracks === 2 && fix.publishedSounds === 1, "publish calls");
  check(titleFor(fix.musicTitles, 3) === "Calm", "saved music title");
  check(titleFor(fix.musicTitles, 4) === "custom-02", "fallback music title");
  check(titleFor(fix.soundTitles, 1) === "Custom cue", "sound title");
  check(fix.copied.length === 3, "copy count");
  check(
    fix.choices.whm === 3 && fix.choices.meditation === undefined,
    "first custom slot and untouched built-in choice"
  );
  check(fix.choices.sunsalutation === 4, "second custom practice choice");
  check(fix.choices.workout === undefined, "missing custom practice choice");
  const restored = migrateLegacyAudio(fix.access);
  let answer2: string = "working";
  for (let frames = 0; frames < 100 && answer2 === "working"; frames++) {
    answer2 = restored.step();
  }
  check(answer2 === "done", "second run done");
  check(
    JSON.stringify(restored.taken()) === '{"tracks":0,"sounds":0,"skipped":0}',
    "second run adds nothing: " + JSON.stringify(restored.taken()) + JSON.stringify(fix.copied)
  );
  check(fix.copied.length === 3, "second run copies nothing");
}

function testFailures(): void {
  const good = "d".repeat(64);
  const fix = harness({
    settings: {
      audio_custom_music_count: "3",
      audio_custom_music_1_path: "custom-02.ogg",
      audio_custom_music_2_path: "custom-03.wav",
      audio_custom_sound_count: "2",
      audio_custom_sound_1_path: "custom-02.wav"
    },
    files: {
      music: [
        { name: "custom-01.wav", size: 10 },
        { name: "custom-02.ogg", size: 20 },
        { name: "custom-03.wav", size: 30 }
      ],
      sounds: [{ name: "custom-02.wav", size: 20 }]
    },
    hashes: {
      "music/custom-02.ogg": good,
      "music/custom-03.wav": "e".repeat(64),
      "sounds/custom-02.wav": "f".repeat(64)
    },
    copies: { "custom-03.wav": "9".repeat(64) },
    validations: { "music/custom-02": ["failed"] }
  });
  const { answer, migration } = run(fix);
  check(answer === "done", "damaged files do not fail the run");
  check(migration.taken().tracks === 0, "damaged music removed");
  check(migration.taken().skipped === 4, "missing sound, missing hash, decoder and copy errors");
  check(fix.droppedTracks.length === 1, "decoder drop");
  check(fix.stagedMusic.length === 0, "no damaged music stays staged");
}

function testScope(): void {
  const gone = harness({ scope: undefined });
  check(run(gone).answer === "failed", "no scope fails");

  const changed = harness({
    settings: { audio_custom_music_count: "1" },
    files: { music: [{ name: "custom-01.wav", size: 10 }], sounds: [] },
    hashes: { "music/custom-01.wav": "g".repeat(64) },
    validations: { "music/custom-01": ["pending", "ready"] }
  });
  const migration = migrateLegacyAudio(changed.access);
  check(migration.step() === "working", "planned");
  check(migration.step() === "working", "placed music");
  changed.state.scope = "account-two";
  check(migration.step() === "failed", "scope change fails");
  check(changed.cancelled.length === 1, "cancelled decoder");
  check(changed.droppedTracks.length === 1, "dropped staged track");
  check(changed.stagedMusic.length === 0, "removed staged track");
}

function testPublish(): void {
  const fix = happy();
  fix.state.failSounds = true;
  const { answer, migration } = run(fix);
  check(answer === "failed", "cue publication failure fails");
  check(
    migration.taken().tracks === 0 && migration.taken().sounds === 0,
    "reset taken"
  );
  check(
    fix.droppedTracks.length === 2 && fix.droppedSounds.length === 1,
    "all staging dropped"
  );
  check(fix.publishedTracks === 0 && fix.publishedSounds === 0, "nothing published");
}

function testDuplicateAndLimit(): void {
  const hash = "h".repeat(64);
  const files: LegacyAudioFile[] = [];
  const settings: Record<string, string> = { audio_custom_sound_count: "12" };
  const hashes: Record<string, string> = {};
  for (let index = 0; index < 12; index++) {
    const tag = index < 9 ? "0" + String(index + 1) : String(index + 1);
    const name = "custom-" + tag + ".wav";
    files.push({ name, size: 100 });
    settings["audio_custom_sound_" + index + "_path"] = name;
    settings["audio_custom_sound_" + index + "_title"] = "Same";
    hashes["sounds/" + name] = String(index) + hash.slice(1);
  }
  const fix = harness({ settings, files: { music: [], sounds: files }, hashes });
  const { answer, migration } = run(fix);
  check(answer === "done", "sound limit done");
  check(migration.taken().sounds === 8, "at most eight sounds");
  check(migration.taken().skipped === 0, "only eight legacy slots are valid");
  check(fix.soundTitles.size === 8, "eight slots used");
  check(fix.stagedSounds.length === 0, "sounds published");
  hashes["sounds/custom-02.wav"] = hashes["sounds/custom-01.wav"];
  settings.audio_cue_bell = "2";
  const duplicate = harness({ settings, files: { music: [], sounds: files }, hashes });
  const again = run(duplicate);
  check(again.answer === "done" && again.migration.taken().sounds === 7,
    "identical files with identical titles share a slot");
  check(duplicate.sounds[0].cues.includes("bell"), "retain cue pointing to duplicate");
}

function testRecovery(): void {
  const fix = happy();
  const first = migrateLegacyAudio(fix.access);
  check(first.step() === "working", "started before shutdown");
  first.stop();
  check(fix.cancelled.length === 1 && !fix.stagedMusic.length, "cancelled and removed pending copy");
  const copy = fix.access.copy;
  fix.access.copy = (kind, name, root, file) =>
    kind === "music" && name === "custom-01.wav" ? undefined : copy(kind, name, root, file);
  const partial = run(fix);
  check(partial.migration.taken().skipped === 1, "failed copy counted");
  check(fix.choices.whm === undefined, "no permanent choice on failed copy");
  check(fix.choices.sunsalutation === 3, "other track uses the free slot");
  fix.access.copy = copy;
  const retry = run(fix);
  check(retry.migration.taken().tracks === 1 && retry.migration.taken().skipped === 0,
        "recovered only the failed copy");
  check(fix.choices.whm === 4 && fix.choices.sunsalutation === 3, "recovered both choices");
}

testRecovery();
testHappy();
testFailures();
testScope();
testPublish();
testDuplicateAndLimit();
print("PASS legacy audio migration, validation, scope and publication");

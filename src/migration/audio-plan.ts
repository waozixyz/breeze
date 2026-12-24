import type { LoadedSound, SoundLoad } from "ziran/audio/audio";
import type { PlacedTrack, PlacedSound } from "waozi/practice/backup";

type Place<T> = (title: string, size: number, taken: number[], same: (hash: string) => boolean,
                 unpack: (root: string, file: string) => void) => T | undefined;

/** A recording sitting in the old app-private audio folder. */
export interface LegacyAudioFile {
  name: string;
  size: number;
}

export interface LegacyAudioTaken {
  tracks: number;
  sounds: number;
  skipped: number;
}

/** Everything the take-over needs, so tests can drive it synthetically. */
export interface LegacyAudioAccess {
  /** Practice settings scope; the run fails when it changes mid-flight. */
  scope: () => string | undefined;
  /** Recovered 2.1.62 settings, audio_custom_*. */
  setting: (name: string) => string | undefined;
  /** History settings such as audio_cue_bell. */
  cue: (name: string) => string | undefined;
  /** A practice's music choice in old numbering, built-ins 0..2. */
  practiceTrack: (key: string) => string | undefined;
  /** Old folder contents, undefined when it cannot be read. */
  list: (kind: "music" | "sounds") => LegacyAudioFile[] | undefined;
  /** SHA-256 of an old recording, undefined when it is gone. */
  hash: (kind: "music" | "sounds", name: string) => string | undefined;
  /** Copies an old recording into the library as ROOT/FILE and returns the
      hash of the copy, or undefined when that failed. */
  copy: (
    kind: "music" | "sounds",
    name: string,
    root: string,
    file: string
  ) => string | undefined;
  /** Starts decoding a copied recording for the format check. */
  validate: (kind: "music" | "sounds", item: PlacedTrack) => SoundLoad;
  placeTrack: Place<PlacedTrack>;
  placeSound: Place<PlacedSound>;
  release: (sound: LoadedSound) => void;
  publishTracks: (items: PlacedTrack[]) => void;
  publishSounds: (items: PlacedSound[]) => boolean;
  dropTracks: (items: PlacedTrack[]) => void;
  dropSounds: (items: PlacedSound[]) => void;
  /** Chooses the music slot of a practice, -1 for none. */
  chooseMusic: (practice: string, track: number) => void;
}

// Same practices and setting keys as the music of Practice.
const practices: [string, string][] = [
  ["whm", "wim_hof"],
  ["meditation", "meditation"],
  ["sunsalutation", "sun_salutation"],
  ["patterns", "3"],
  ["taichi", "tai_chi"],
  ["astral_projection", "5"],
  ["workout", "6"]
];
const cueNames = ["breath_in", "breath_out", "bell"];

interface Job {
  kind: "music" | "sounds";
  name: string;
  title: string;
  size: number;
  number: number;
  hash: string;
}

function clampCount(value: string | undefined, max: number): number {
  const number = Number(value);
  return Number.isSafeInteger(number) && number > 0 ? Math.min(number, max) : 0;
}

function chosenCue(value: string | undefined, max: number): number {
  const number = Number(value);
  // 2.1.62 clamped a cue past the count back to the built-in sound.
  return Number.isSafeInteger(number) && number >= 1 && number <= max ? number : 0;
}

function plainName(name: string): string {
  const at = name.lastIndexOf(".");
  return at > 0 ? name.slice(0, at) : name;
}

/** Copies the old music and cue recordings into the Practice libraries, one
    small step per frame. Every file is copied once, checked by hash and by
    the decoder, and staged copies are dropped again on any failure, so the
    same run twice never duplicates a library. */
export function migrateLegacyAudio(access: LegacyAudioAccess): {
  step: () => "working" | "done" | "failed";
  stop: () => void;
  taken: () => LegacyAudioTaken;
} {
  const scope = access.scope();
  const taken: LegacyAudioTaken = { tracks: 0, sounds: 0, skipped: 0 };
  const placed: PlacedTrack[] = [];
  const staged: PlacedSound[] = [];
  const numbers = new Map<PlacedTrack, number>();
  const wanted: Record<string, number> = {};
  const musicByNumber = new Map<number, PlacedTrack>();
  const signatures = new Map<string, number>();
  const musicAliases = new Map<number, number>();
  let pending: Job[] = [];
  let checking: { load: SoundLoad; job: Job; item: PlacedTrack } | undefined;
  let state: "working" | "done" | "failed" = "working";
  let cued = false;
  let published = false;
  let planned = false;

  function plan(): void {
    const soundCount = clampCount(access.setting("audio_custom_sound_count"), 8);
    for (const cue of cueNames) {
      const number = chosenCue(access.cue("audio_cue_" + cue), soundCount);
      if (number) {
        wanted[cue] = number;
      }
    }
    const jobs: Job[] = [];
    for (const [kind, max, prefix] of [
      ["music", 16, "audio_custom_music_"],
      ["sounds", 8, "audio_custom_sound_"]
    ] as const) {
      const total = clampCount(access.setting(prefix + "count"), max);
      if (!total) continue;
      const files = access.list(kind);
      if (!files) throw new Error("Cannot read old audio folder");
      for (let index = 0; index < total; index++) {
        const number = index + 1;
        const tag = number < 10 ? "0" + String(number) : String(number);
        const saved = access.setting(prefix + index + "_path");
        const found =
          files.find((file) => file.name === saved) ??
          files.find((file) => file.name.startsWith("custom-" + tag + "."));
        const hash = found === undefined ? undefined : access.hash(kind, found.name);
        if (found === undefined || hash === undefined) {
          taken.skipped++;
          continue;
        }
        const savedTitle = access.setting(prefix + index + "_title") ?? "";
        const title =
          savedTitle && savedTitle !== "Custom audio"
            ? savedTitle
            : plainName(found.name);
        const signature = kind + " " + title + " " + found.size + " " + hash;
        const original = signatures.get(signature);
        if (original !== undefined) {
          if (kind === "music") musicAliases.set(number, original);
          else for (const cue of cueNames) {
            if (wanted[cue] === number) wanted[cue] = original;
          }
          continue;
        }
        signatures.set(signature, number);
        jobs.push({
          kind,
          name: found.name,
          title,
          size: found.size,
          number,
          hash
        });
      }
    }
    pending = jobs;
  }

  function fail(): "failed" {
    state = "failed";
    taken.tracks = taken.sounds = taken.skipped = 0;
    checking?.load.cancel();
    checking = undefined;
    access.dropSounds(staged.splice(0));
    access.dropTracks(placed.splice(0));
    return "failed";
  }

  function place(job: Job): "working" | "failed" {
    const same = (digest: string) => digest === job.hash;
    const unpack = (root: string, file: string) => {
      const copied = access.copy(job.kind, job.name, root, file);
      if (copied === undefined || copied !== job.hash) {
        throw new Error("damaged copy");
      }
    };
    const busy = (job.kind === "music" ? placed : staged).map((item) => item.slot);
    try {
      if (job.kind === "music") {
        const item = access.placeTrack(job.title, job.size, busy, same, unpack);
        if (item === undefined) {
          taken.skipped++;
        } else {
          placed.push(item);
          musicByNumber.set(job.number, item);
          if (item.added !== undefined) {
            taken.tracks++;
            checking = { load: access.validate("music", item), job, item };
          }
        }
      } else {
        const item = access.placeSound(job.title, job.size, busy, same, unpack);
        if (item === undefined) {
          taken.skipped++;
        } else {
          staged.push(item);
          numbers.set(item, job.number);
          if (item.added !== undefined) {
            taken.sounds++;
            checking = { load: access.validate("sounds", item), job, item };
          }
        }
      }
    } catch {
      // A decoder can fail before returning a handle. Never publish that file.
      const track = musicByNumber.get(job.number);
      if (job.kind === "music" && track?.added) {
        access.dropTracks([track]);
        musicByNumber.delete(job.number);
        placed.pop();
        taken.tracks--;
      }
      const sound = staged[staged.length - 1];
      if (job.kind === "sounds" && sound?.added && numbers.get(sound) === job.number) {
        access.dropSounds([sound]);
        numbers.delete(sound);
        staged.pop();
        taken.sounds--;
      }
      taken.skipped++;
    }
    return "working";
  }

  /** False while the decoder is still working. A broken recording leaves. */
  function checked(): boolean {
    const entry = checking;
    if (entry === undefined) {
      return true;
    }
    const result = entry.load.poll();
    if (result.state === "pending") {
      return false;
    }
    checking = undefined;
    if (result.state === "ready") {
      access.release(result.sound);
      return true;
    }
    if (entry.job.kind === "music") {
      const at = placed.indexOf(entry.item);
      if (at >= 0) {
        placed.splice(at, 1);
        access.dropTracks([entry.item]);
        taken.tracks--;
        musicByNumber.delete(entry.job.number);
      }
    } else {
      const item = entry.item as PlacedSound;
      const at = staged.indexOf(item);
      if (at >= 0) {
        staged.splice(at, 1);
        access.dropSounds([item]);
        taken.sounds--;
        numbers.delete(item);
      }
    }
    taken.skipped++;
    return true;
  }

  function remap(practice: string, key: string): void {
    const old = Number(access.practiceTrack(key));
    // Built-ins keep their keys. Track 3 corresponds to custom-01.
    if (!Number.isSafeInteger(old) || old < 3 || old > 18) return;
    const item = musicByNumber.get(musicAliases.get(old - 2) ?? (old - 2));
    // An explicit choice is never replaced on a later launch. If a copy was
    // interrupted or ran out of space, leave the choice open for recovery.
    if (item) access.chooseMusic(practice, item.slot);
  }

  function finish(): "working" | "done" | "failed" {
    if (!cued) {
      cued = true;
      for (const item of staged) {
        const number = numbers.get(item);
        item.cues =
          number === undefined ? [] : cueNames.filter((cue) => wanted[cue] === number);
      }
      return "working";
    }
    if (!published) {
      published = true;
      if (!access.publishSounds(staged)) {
        return fail();
      }
      access.publishTracks(placed);
      for (const [practice, key] of practices) {
        remap(practice, key);
      }
      state = "done";
      return "done";
    }
    return "done";
  }

  function advance(): "working" | "done" | "failed" {
    if (access.scope() !== scope) {
      return fail();
    }
    if (!planned) {
      planned = true;
      plan();
    }
    if (!checked()) {
      return "working";
    }
    const job = pending.shift();
    if (job !== undefined) {
      return place(job);
    }
    return finish();
  }

  return {
    step: () => {
      if (state !== "working") {
        return state;
      }
      if (scope === undefined) {
        return fail();
      }
      try {
        return advance();
      } catch {
        return fail();
      }
    },
    stop: () => {
      if (state === "working") {
        fail();
      }
    },
    taken: () => taken
  };
}

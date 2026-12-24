import { service } from "ziran";
import { loadStream, release, type SoundLoad } from "ziran/audio/audio";
import { fileLibrary } from "ziran/files/workspace";
import {
  checkSound,
  dropSounds,
  dropTracks,
  placeSound,
  placeTrack,
  publishSounds,
  publishTracks,
  type PlacedSound,
  type PlacedTrack
} from "waozi/practice/backup";
import {
  practiceSettingsScope,
  restoreLegacyMusic
} from "waozi/practice/legacy";
import { legacyPracticeSetting, legacySetting, legacySupplement } from "./legacy";

import { migrateLegacyAudio, type LegacyAudioFile } from "./audio-plan";

const limit = 128 * 1024 * 1024;
const legacy = service("breeze-legacy");
const colon = String.fromCharCode(58);
const slash = String.fromCharCode(47);

function parseList(text: string | undefined): LegacyAudioFile[] | undefined {
  // A cleared device has no old folder; that is not a failure.
  if (text === undefined || text === "missing") {
    return [];
  }
  if (text === "failed") {
    return undefined;
  }
  const files: LegacyAudioFile[] = [];
  for (const line of text.split("\n")) {
    if (!line) {
      continue;
    }
    const at = line.lastIndexOf(" ");
    const size = Number(line.slice(at + 1));
    if (at <= 0 || !Number.isSafeInteger(size) || size < 0) {
      return undefined;
    }
    files.push({ name: line.slice(0, at), size });
  }
  return files;
}

function parseHash(text: string | undefined): string | undefined {
  return text !== undefined && /^[0-9a-f]{64}$/.test(text) ? text : undefined;
}

function validation(kind: "music" | "sounds", item: PlacedTrack): SoundLoad {
  if (kind === "sounds") {
    return checkSound(item as PlacedSound);
  }
  try {
    const reader = fileLibrary("practice-music").open(item.added ?? "", limit);
    try {
      return loadStream(reader);
    } finally {
      reader.close();
    }
  } catch {
    const broken: SoundLoad = {
      poll: () => ({ state: "failed" }),
      cancel: () => undefined
    };
    return broken;
  }
}

/** The take-over of the 2.1.62 music and cue recordings for this account.
    Call step() once per frame until it reports done or failed. */
export function legacyAudioMigration(): ReturnType<typeof migrateLegacyAudio> {
  return migrateLegacyAudio({
    scope: practiceSettingsScope,
    setting: (name) => legacySupplement()?.settings[name],
    cue: legacySetting,
    practiceTrack: (key) => legacyPracticeSetting("practice_music_track_" + key),
    list: (kind) => parseList(legacy("audio:" + kind)),
    hash: (kind, name) => parseHash(legacy("audio-hash:" + kind + colon + name)),
    copy: (kind, name, root, file) =>
      parseHash(
        legacy("copy-audio:" + kind + colon + name + colon + root + slash + file)
      ),
    validate: validation,
    placeTrack,
    placeSound,
    release,
    publishTracks,
    publishSounds,
    dropTracks,
    dropSounds,
    chooseMusic: restoreLegacyMusic
  });
}

import { Image } from "react-native";
import Sound from "react-native-sound";

import bell from "./sounds/bell.opus";
import breathIn from "./sounds/breath-in.opus";
import breathOut from "./sounds/breath-out.opus";
import hold from "./sounds/hold.opus";

export type Cue = "bell" | "inhale" | "exhale" | "hold";

const sources: Record<Cue, number> = {
  bell,
  inhale: breathIn,
  exhale: breathOut,
  hold
};

const players = new Map<Cue, Sound>();

/** Decode every cue up front, so the first breath starts on time. */
export function loadCues(onError: (cue: Cue) => void): void {
  Sound.setCategory("Playback", true);
  for (const cue of Object.keys(sources) as Cue[]) {
    // Metro names the resource that holds an imported sound.
    const uri = Image.resolveAssetSource(sources[cue])?.uri ?? "";
    const player = new Sound(uri, "", (error) => {
      if (error) {
        onError(cue);
      } else {
        players.set(cue, player);
      }
    });
  }
}

/** Play a cue from its beginning. A cue that still sounds starts again. */
export function playCue(cue: Cue): void {
  const player = players.get(cue);
  player?.stop(() => player.play());
}

/** Silence the breath cues. The bell rings out. */
export function stopCues(): void {
  for (const [cue, player] of players) {
    if (cue !== "bell") {
      player.stop();
    }
  }
}

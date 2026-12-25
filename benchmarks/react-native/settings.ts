import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useState } from "react";
import { clampSeconds, PHASES, PRESETS, type Pattern, type Preset } from "./pattern";

import { durationMaxMinutes } from "../../../practice/runners/pattern-settings";

export interface Settings {
  preset: Preset;
  custom: Pattern;
  /** Session length, or 0 for an open session. */
  minutes: number;
  /** Patterns whose session shows the timer. Off unless chosen. */
  timers: Partial<Record<Preset, boolean>>;
  holdTone: boolean;
}

const defaults: Settings = {
  preset: "box",
  custom: [4, 4, 4, 4],
  minutes: 5,
  timers: {},
  holdTone: false
};

const KEY = "breathing-patterns";

function restore(saved: string | null): Settings {
  if (saved === null) {
    return defaults;
  }
  const value = { ...defaults, ...(JSON.parse(saved) as Partial<Settings>) };
  const [inhale, holdIn, exhale, holdOut] = PHASES.map((phase) =>
    clampSeconds(phase, value.custom[phase])
  );
  return {
    ...value,
    preset: PRESETS.includes(value.preset) ? value.preset : defaults.preset,
    custom: [inhale, holdIn, exhale, holdOut],
    minutes: Math.min(durationMaxMinutes, Math.max(0, value.minutes))
  };
}

/** The saved settings, or undefined while they load, and a way to change them. */
export function useSettings(): [
  Settings | undefined,
  (change: Partial<Settings>) => void
] {
  const [settings, setSettings] = useState<Settings>();

  useEffect(() => {
    AsyncStorage.getItem(KEY).then((saved) => setSettings(restore(saved)));
  }, []);

  const update = useCallback((change: Partial<Settings>) => {
    setSettings((current) => {
      const next = { ...(current ?? defaults), ...change };
      AsyncStorage.setItem(KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  return [settings, update];
}

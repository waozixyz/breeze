import { PatternSettings } from "../../../practice/runners/pattern-settings";
import { StyleSheet, Switch, Text, View } from "react-native";
import { PatternAction } from "../../../practice/runners/pattern-actions";
import {
  EXHALE,
  HOLD_IN,
  HOLD_OUT,
  INHALE,
  PHASES,
  PRESETS,
  type Pattern,
  type Phase
} from "./pattern";
import { type Settings } from "./settings";
import { playCue, type Cue } from "./sounds";
import { strings } from "./strings";
import { useTheme } from "./theme";

export const phaseNames: Record<Phase, string> = {
  [INHALE]: strings.inhale,
  [HOLD_IN]: strings.holdIn,
  [EXHALE]: strings.exhale,
  [HOLD_OUT]: strings.holdOut
};

const previews: [Cue, string][] = [
  ["bell", strings.bell],
  ["inhale", strings.inhale],
  ["exhale", strings.exhale],
  ["hold", strings.hold]
];

function withSeconds(pattern: Pattern, phase: Phase, seconds: number): Pattern {
  const [inhale, holdIn, exhale, holdOut] = PHASES.map((each) =>
    each === phase ? seconds : pattern[each]
  );
  return [inhale, holdIn, exhale, holdOut];
}

export function SettingsPanel(props: {
  settings: Settings;
  onChange: (change: Partial<Settings>) => void;
}) {
  const theme = useTheme();
  const { settings, onChange } = props;
  const { preset, custom, timers, holdTone, minutes } = settings;
  const track = { false: theme.divider, true: theme.primary };
  return (
    <View style={styles.panel}>
      <PatternSettings
        presetName={strings[preset]}
        labels={{
          preset: strings.pattern,
          timer: strings.showTimer,
          custom: strings.customSeconds,
          savedHint: strings.savedHint,
          duration: strings.minutes,
          durationOpen: strings.open,
          phases: [strings.inhale, strings.holdIn, strings.exhale, strings.holdOut]
        }}
        customVisible={preset === "custom"}
        showTimer={timers[preset] ?? false}
        customParts={custom}
        durationMinutes={minutes}
        theme={{
          label: theme.text,
          value: theme.text,
          hint: theme.muted,
          button: theme.tonal,
          buttonText: theme.text,
          buttonDisabled: theme.divider,
          buttonDisabledText: theme.muted
        }}
        onCyclePreset={() =>
          onChange({ preset: PRESETS[(PRESETS.indexOf(preset) + 1) % PRESETS.length] })
        }
        onShowTimerChange={(value) =>
          onChange({ timers: { ...timers, [preset]: value } })
        }
        onCustomPart={(part, value) =>
          onChange({ custom: withSeconds(custom, PHASES[part], value) })
        }
        onDurationChange={(minutes) => onChange({ minutes })}
      />
      <Text style={[styles.heading, { color: theme.primary }]}>{strings.sounds}</Text>
      <View style={styles.row}>
        <Text style={{ flex: 1, color: theme.text }}>{strings.holdTone}</Text>
        <Switch
          testID="hold-tone"
          accessibilityLabel={strings.holdTone}
          trackColor={track}
          thumbColor={theme.surface}
          value={holdTone}
          onValueChange={(value) => onChange({ holdTone: value })}
        />
      </View>
      <View style={styles.previews}>
        {previews.map(([cue, label]) => (
          <PatternAction
            key={cue}
            colors={theme}
            id={`preview-${cue}`}
            kind="tonal"
            label={label}
            onPress={() => playCue(cue)}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { gap: 8 },
  row: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 48 },
  heading: { fontSize: 15, fontWeight: "600", marginTop: 4 },
  previews: { flexDirection: "row", flexWrap: "wrap", gap: 8 }
});

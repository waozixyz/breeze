import { Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { Button, Row, Stepper } from "./controls";
import {
  EXHALE,
  HOLD_IN,
  HOLD_OUT,
  INHALE,
  MAX_SECONDS,
  minimumSeconds,
  patternFor,
  PHASES,
  PRESETS,
  type Pattern,
  type Phase
} from "./pattern";
import { MAX_MINUTES, MINUTE_STEP, type Settings } from "./settings";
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
      <Text style={[styles.heading, { color: theme.primary }]}>{strings.pattern}</Text>
      {PRESETS.map((each) => {
        const selected = each === preset;
        const color = selected ? theme.onPrimary : theme.text;
        return (
          <Pressable
            key={each}
            testID={`preset-${each}`}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            onPress={() => onChange({ preset: each })}
            style={[
              styles.preset,
              { backgroundColor: selected ? theme.primary : theme.tonal }
            ]}
          >
            <Text style={[styles.presetName, { color }]}>{strings[each]}</Text>
            <Text style={[styles.presetTimes, { color }]}>
              {patternFor(each, custom).join("–")}
            </Text>
          </Pressable>
        );
      })}
      {preset === "custom" ? (
        <View>
          <Text style={[styles.heading, { color: theme.primary }]}>
            {strings.customSeconds}
          </Text>
          {PHASES.map((phase) => (
            <Stepper
              key={phase}
              testID={`custom-${phase}`}
              label={phaseNames[phase]}
              value={custom[phase]}
              min={minimumSeconds(phase)}
              max={MAX_SECONDS}
              onChange={(value) =>
                onChange({ custom: withSeconds(custom, phase, value) })
              }
            />
          ))}
        </View>
      ) : null}
      <Row label={strings.showTimer}>
        <Switch
          testID="show-timer"
          accessibilityLabel={strings.showTimer}
          trackColor={track}
          thumbColor={theme.surface}
          value={timers[preset] ?? false}
          onValueChange={(value) =>
            onChange({ timers: { ...timers, [preset]: value } })
          }
        />
      </Row>
      <Stepper
        testID="minutes"
        label={strings.minutes}
        value={minutes}
        text={minutes === 0 ? strings.open : undefined}
        min={0}
        max={MAX_MINUTES}
        step={MINUTE_STEP}
        onChange={(value) => onChange({ minutes: value })}
      />
      <Text style={[styles.heading, { color: theme.primary }]}>{strings.sounds}</Text>
      <Row label={strings.holdTone}>
        <Switch
          testID="hold-tone"
          accessibilityLabel={strings.holdTone}
          trackColor={track}
          thumbColor={theme.surface}
          value={holdTone}
          onValueChange={(value) => onChange({ holdTone: value })}
        />
      </Row>
      <View style={styles.previews}>
        {previews.map(([cue, label]) => (
          <Button
            key={cue}
            testID={`preview-${cue}`}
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
  heading: { fontSize: 15, fontWeight: "600", marginTop: 4 },
  preset: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    minHeight: 44,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 8
  },
  presetName: { flexShrink: 1, fontSize: 16, fontWeight: "500" },
  presetTimes: { fontSize: 16, fontWeight: "500" },
  previews: { flexDirection: "row", flexWrap: "wrap", gap: 8 }
});

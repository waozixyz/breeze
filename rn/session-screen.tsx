import { useCallback, useEffect, useState } from "react";
import {
  Animated,
  BackHandler,
  StyleSheet,
  Text,
  useWindowDimensions,
  View
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button, Dialog, IconButton } from "./controls";
import { ClockIcon } from "./icons";
import {
  canStepBack,
  clockText,
  EXHALE,
  INHALE,
  patternFor,
  PHASES,
  type Pace,
  type Pattern
} from "./pattern";
import { useSession } from "./session";
import { phaseNames, SettingsPanel } from "./settings-panel";
import type { Settings } from "./settings";
import { playCue, stopCues } from "./sounds";
import { strings } from "./strings";
import { useTheme } from "./theme";

export interface Result {
  pattern: Pattern;
  cycles: number;
  seconds: number;
}

/** Shorter sessions are not worth keeping. */
const SAVED_SECONDS = 60;

export function SessionScreen(props: {
  settings: Settings;
  onChange: (change: Partial<Settings>) => void;
  /** RESULT is missing when the session was left without saving. */
  onEnd: (result?: Result) => void;
}) {
  const { settings, onChange, onEnd } = props;
  const { preset, custom, minutes, holdTone } = settings;
  const pattern = patternFor(preset, custom);
  const [configuring, setConfiguring] = useState(false);
  const [leaving, setLeaving] = useState(false);

  const onPhase = useCallback(
    ({ phase }: Pace) => {
      if (phase === INHALE) {
        playCue("inhale");
      } else if (phase === EXHALE) {
        playCue("exhale");
      } else if (holdTone) {
        playCue("hold");
      }
    },
    [holdTone]
  );

  const finish = useCallback(
    (pace: Pace) => {
      stopCues();
      onEnd({ pattern, cycles: pace.cycle, seconds: pace.elapsed });
    },
    [pattern, onEnd]
  );

  const onFinish = useCallback(
    (pace: Pace) => {
      finish(pace);
      playCue("bell");
    },
    [finish]
  );

  const session = useSession({
    pattern,
    limit: minutes * 60,
    held: leaving,
    onPhase,
    onFinish
  });
  const { pace, paused } = session;

  useEffect(() => {
    playCue("inhale");
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      setLeaving(true);
      return true;
    });
    return () => back.remove();
  }, []);

  useEffect(() => {
    if (paused) {
      stopCues();
    }
  }, [paused]);

  const jump = (direction: 1 | -1) => {
    stopCues();
    session.jump(direction);
  };

  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const saved = pace.elapsed >= SAVED_SECONDS;
  return (
    <View
      style={[
        styles.screen,
        {
          backgroundColor: theme.background,
          paddingTop: insets.top + 16,
          paddingBottom: insets.bottom + 16
        }
      ]}
    >
      <View style={styles.toolbar}>
        <IconButton
          testID="back"
          icon="back"
          label={strings.back}
          onPress={() => setLeaving(true)}
        />
        <Text
          accessibilityRole="header"
          numberOfLines={1}
          style={[styles.title, { color: theme.text }]}
        >
          {preset === "box" ? strings.title : strings[preset]}
        </Text>
        <IconButton
          testID="settings"
          icon="settings"
          label={strings.settings}
          onPress={() => setConfiguring(true)}
        />
      </View>
      <Progress
        pace={pace}
        pattern={pattern}
        minutes={minutes}
        timer={settings.timers[preset] ?? false}
      />
      <Disc breath={session.breath} pace={pace} pattern={pattern} />
      <View style={styles.transport}>
        <IconButton
          testID="previous"
          icon="previous"
          label={strings.previous}
          size={48}
          disabled={!canStepBack(pace)}
          onPress={() => jump(-1)}
        />
        <IconButton
          testID="pause"
          icon={paused ? "play" : "pause"}
          label={paused ? strings.resume : strings.pause}
          size={58}
          filled
          onPress={session.toggle}
        />
        <IconButton
          testID="next"
          icon="next"
          label={strings.next}
          size={48}
          onPress={() => jump(1)}
        />
      </View>
      <Dialog
        visible={configuring}
        title={strings.settings}
        onClose={() => setConfiguring(false)}
        actions={
          <Button
            testID="settings-done"
            kind="filled"
            label={strings.done}
            onPress={() => setConfiguring(false)}
          />
        }
      >
        <SettingsPanel settings={settings} onChange={onChange} />
      </Dialog>
      <Dialog
        visible={leaving}
        title={strings.exitTitle}
        onClose={() => setLeaving(false)}
        actions={
          <>
            {saved ? (
              <Button
                testID="exit-save"
                kind="filled"
                label={strings.save}
                onPress={() => finish(pace)}
              />
            ) : null}
            <Button
              testID="exit-discard"
              kind="tonal"
              label={strings.exit}
              onPress={() => {
                stopCues();
                onEnd();
              }}
            />
            <Button
              testID="exit-cancel"
              kind="text"
              label={strings.cancel}
              onPress={() => setLeaving(false)}
            />
          </>
        }
      >
        <Text style={[styles.message, { color: theme.text }]}>
          {saved ? strings.exitSave : strings.exitShort}
        </Text>
      </Dialog>
    </View>
  );
}

function Progress(props: {
  pace: Pace;
  pattern: Pattern;
  minutes: number;
  timer: boolean;
}) {
  const theme = useTheme();
  const { pace, pattern, minutes, timer } = props;
  const time = minutes > 0 ? minutes * 60 - pace.elapsed : pace.elapsed;
  return (
    <View style={styles.progress}>
      <View style={styles.summary}>
        <Text testID="cycle" style={[styles.cycle, { color: theme.text }]}>
          {strings.cycle} {pace.cycle + 1}
        </Text>
        {timer ? (
          <View style={styles.timer}>
            <ClockIcon color={theme.muted} />
            <Text testID="timer" style={[styles.time, { color: theme.muted }]}>
              {clockText(Math.max(0, time))}
            </Text>
          </View>
        ) : null}
      </View>
      <View style={styles.phases} accessibilityElementsHidden>
        {PHASES.filter((phase) => pattern[phase] > 0).map((phase) => (
          <View
            key={phase}
            style={[
              styles.phase,
              {
                backgroundColor: phase > pace.phase ? theme.divider : theme.primary,
                opacity: phase < pace.phase ? 0.45 : 1
              }
            ]}
          />
        ))}
      </View>
    </View>
  );
}

function Disc(props: { breath: Animated.Value; pace: Pace; pattern: Pattern }) {
  const theme = useTheme();
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { breath, pace, pattern } = props;
  const height = window.height - insets.top - insets.bottom;
  const stage = Math.max(112, Math.min(height * 0.55, height - 315));
  const size = Math.max(112, Math.min(240, window.width - 48, Math.floor(stage) - 2));
  const count = Math.max(1, pattern[pace.phase] - pace.second);
  const spent = PHASES.reduce<number>(
    (sum, phase) => (phase < pace.phase ? sum + pattern[phase] : sum),
    pace.second
  );
  const total = pattern.reduce((sum, seconds) => sum + seconds, 0);
  const scale = breath.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] });
  return (
    <View style={[styles.stage, { height: stage }]}>
      <View
        testID="disc"
        accessible
        accessibilityRole="progressbar"
        accessibilityValue={{
          min: 0,
          max: 100,
          now: Math.round((100 * spent) / total),
          text: `${phaseNames[pace.phase]} ${count}`
        }}
        style={[styles.face, { width: size, height: size }]}
      >
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            {
              borderRadius: size / 2,
              backgroundColor: theme.primary,
              transform: [{ scale }]
            }
          ]}
        />
        <View style={[styles.cue, { width: Math.floor(size * 0.48) }]}>
          <Text testID="phase" style={[styles.phaseName, { color: theme.onDisc }]}>
            {phaseNames[pace.phase]}
          </Text>
          <Text
            testID="count"
            style={[
              styles.count,
              { color: theme.onDisc, fontSize: Math.min(40, Math.floor(size * 0.15)) }
            ]}
          >
            {count}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: "center", gap: 12, paddingHorizontal: 16 },
  toolbar: { flexDirection: "row", alignItems: "center", alignSelf: "stretch", gap: 8 },
  title: { flex: 1, fontSize: 18, fontWeight: "600", textAlign: "center" },
  progress: {
    width: "100%",
    maxWidth: 400,
    gap: 10,
    paddingHorizontal: 8,
    paddingVertical: 4
  },
  summary: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  cycle: { fontSize: 18, fontWeight: "600" },
  timer: { flexDirection: "row", alignItems: "center", gap: 6 },
  time: { fontSize: 16, fontWeight: "500", fontVariant: ["tabular-nums"] },
  phases: { flexDirection: "row", gap: 6 },
  phase: { flex: 1, height: 5, borderRadius: 3 },
  stage: { alignSelf: "stretch", alignItems: "center", justifyContent: "center" },
  face: { alignItems: "center", justifyContent: "center" },
  cue: { alignItems: "center", gap: 3 },
  phaseName: { fontSize: 16, fontWeight: "600", textAlign: "center" },
  count: { fontWeight: "600", textAlign: "center", fontVariant: ["tabular-nums"] },
  transport: { flexDirection: "row", alignItems: "center", gap: 28 },
  message: { fontSize: 16 }
});

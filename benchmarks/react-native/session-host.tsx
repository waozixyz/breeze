import {
  PatternAction,
  PatternExitActions,
  canSavePattern
} from "../../../practice/runners/pattern-actions";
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
import { Dialog } from "./modal-host";
import { PlaybackRow } from "../../../practice/runners/playback-row";
import {
  PatternSession,
  patternDimensions
} from "../../../practice/runners/pattern-session";
import { minimumDiscScale, PatternFace, PatternProgress } from "../../../practice/runners/pattern-face";
import {
  canStepBack,
  clockText,
  cyclePercent,
  phaseCountdown,
  soundForPhase,
  patternFor,
  type Pace,
  type Pattern
} from "./pattern";
import { useSession } from "./session";
import { phaseNames, SettingsHost } from "./settings-host";
import type { Settings } from "./settings";
import { playCue, stopCues } from "./sounds";
import { strings } from "./strings";
import { useTheme } from "./theme";

export interface Result {
  pattern: Pattern;
  cycles: number;
  seconds: number;
}

export function SessionHost(props: {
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
      const cue = soundForPhase(phase, holdTone);
      if (cue) playCue(cue);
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
  const window = useWindowDimensions();
  const dimensions = patternDimensions(
    window.width,
    window.height - insets.top - insets.bottom
  );
  const count = phaseCountdown(pace, pattern);
  const title = preset === "box" ? strings.title : strings[preset];
  const saved = canSavePattern(pace.elapsed);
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
      <PatternSession
        title={title}
        color={theme.text}
        divider={theme.divider}
        labels={{ back: strings.back, settings: strings.settings }}
        back={() => setLeaving(true)}
        settings={() => setConfiguring(true)}
        stageHeight={dimensions.stage}
        face={
          <PatternFace
            size={dimensions.size}
            compact={false}
            dark={theme.dark}
            title={title}
            ringValue={cyclePercent(pace, pattern)}
            valueText={`${phaseNames[pace.phase]} ${count}`}
            phaseLabel={phaseNames[pace.phase]}
            countText={String(count)}
            disc={
              <Animated.View
                style={[
                  StyleSheet.absoluteFill,
                  {
                    borderRadius: dimensions.size / 2,
                    backgroundColor: theme.primary,
                    transform: [
                      {
                        scale: session.breath.interpolate({
                          inputRange: [0, 1],
                          outputRange: [minimumDiscScale(dimensions.size, false), 1]
                        })
                      }
                    ]
                  }
                ]}
              />
            }
          />
        }
        progress={
          <PatternProgress
            cycleText={`${strings.cycle} ${pace.cycle + 1}`}
            showTimer={settings.timers[preset] ?? false}
            timeText={clockText(
              Math.max(0, minutes > 0 ? minutes * 60 - pace.elapsed : pace.elapsed)
            )}
            color={theme.text}
            timerStyle={{ color: theme.muted }}
            parts={pattern}
            phase={pace.phase}
            phaseStyles={{
              current: { backgroundColor: theme.primary },
              complete: { backgroundColor: theme.primary, opacity: 0.45 },
              idle: { backgroundColor: theme.divider }
            }}
          />
        }
        controls={
          <PlaybackRow
            ids={{
              previous: "practice-patterns-back",
              pause: "practice-patterns-pause",
              next: "practice-patterns-skip"
            }}
            labels={{
              previous: strings.previous,
              pause: strings.pause,
              resume: strings.resume,
              next: strings.next
            }}
            visible={true}
            paused={paused}
            previous={() => jump(-1)}
            toggle={session.toggle}
            next={() => jump(1)}
            disablePrevious={!canStepBack(pace)}
            colors={{
              step: theme.text,
              stepDisabled: theme.divider,
              center: theme.primary,
              centerText: theme.onPrimary,
              centerPressed: theme.muted
            }}
          />
        }
      />
      <Dialog
        visible={configuring}
        title={strings.settings}
        onClose={() => setConfiguring(false)}
        actions={
          <PatternAction
            id="practice-patterns-config-done"
            colors={theme}
            label={strings.done}
            onPress={() => setConfiguring(false)}
          />
        }
      >
        <SettingsHost settings={settings} onChange={onChange} />
      </Dialog>
      <Dialog
        visible={leaving}
        title={strings.exitTitle}
        onClose={() => setLeaving(false)}
        actions={
          <PatternExitActions
            seconds={pace.elapsed}
            colors={theme}
            labels={{
              save: strings.save,
              discard: strings.exit,
              cancel: strings.cancel
            }}
            onSave={() => finish(pace)}
            onDiscard={() => {
              stopCues();
              onEnd();
            }}
            onCancel={() => setLeaving(false)}
          />
        }
      >
        <Text style={[styles.message, { color: theme.text }]}>
          {saved ? strings.exitSave : strings.exitShort}
        </Text>
      </Dialog>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: "center", gap: 12, paddingHorizontal: 16 },
  message: { fontSize: 16 }
});

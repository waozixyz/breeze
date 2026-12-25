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
import { Dialog, IconButton } from "./controls";
import {
  PatternSession,
  patternDimensions
} from "../../../practice/runners/pattern-session";
import { PatternFace, PatternProgress } from "../../../practice/runners/pattern-face";
import {
  canStepBack,
  clockText,
  cyclePercent,
  phaseCountdown,
  EXHALE,
  INHALE,
  patternFor,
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
  const window = useWindowDimensions();
  const dimensions = patternDimensions(
    window.width,
    window.height - insets.top - insets.bottom
  );
  const count = phaseCountdown(pace, pattern);
  const title = preset === "box" ? strings.title : strings[preset];
  const saved = canSavePattern(pace.elapsed);
  const colors = {
    primary: theme.primary,
    onPrimary: theme.onPrimary,
    tonal: theme.tonal,
    onTonal: theme.text
  };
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
                          outputRange: [0.5, 1]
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
        }
      />
      <Dialog
        visible={configuring}
        title={strings.settings}
        onClose={() => setConfiguring(false)}
        actions={
          <PatternAction
            id="practice-patterns-config-done"
            colors={colors}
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
          <PatternExitActions
            seconds={pace.elapsed}
            colors={colors}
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
  transport: { flexDirection: "row", alignItems: "center", gap: 28 },
  message: { fontSize: 16 }
});

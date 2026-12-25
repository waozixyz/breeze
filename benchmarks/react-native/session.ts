import { useCallback, useEffect, useReducer, useRef } from "react";
import { Animated, Easing, useAnimatedValue } from "react-native";
import { breathAt, START, step, tick, type Pace, type Pattern } from "./pattern";

const SECOND = 1000;

interface State {
  pace: Pace;
  paused: boolean;
  /** Counts the jumps, so a jump within one phase also restarts its motion. */
  jumps: number;
}

export interface Session {
  pace: Pace;
  paused: boolean;
  /** 0 when the lungs are empty, 1 when they are full. */
  breath: Animated.Value;
  toggle: () => void;
  jump: (direction: 1 | -1) => void;
}

/**
 * Runs a breathing session of LIMIT seconds, or an open one when LIMIT is 0.
 * HELD stops the clock while a question is open.
 */
export function useSession(options: {
  pattern: Pattern;
  limit: number;
  held: boolean;
  onPhase: (pace: Pace) => void;
  onFinish: (pace: Pace) => void;
}): Session {
  const { pattern, limit, held, onPhase, onFinish } = options;
  const [state, change] = useReducer(
    (current: State, next: Partial<State>): State => ({ ...current, ...next }),
    { pace: START, paused: false, jumps: 0 }
  );
  const { pace, paused, jumps } = state;
  const running = !paused && !held;
  const breath = useAnimatedValue(0);

  // The current second ends at DUE while the clock runs. A stopped clock keeps
  // what is LEFT of it.
  const clock = useRef({ due: 0, left: SECOND });

  useEffect(() => {
    if (!running) {
      return;
    }
    const time = clock.current;
    time.due = performance.now() + time.left;
    return () => {
      time.left = time.due - performance.now();
    };
  }, [running, jumps]);

  useEffect(() => {
    if (!running) {
      return;
    }
    const time = clock.current;
    const timer = setTimeout(() => {
      // Timers sleep with the app, so more than one second may have passed.
      let next = pace;
      let finished: boolean;
      do {
        next = tick(next, pattern);
        time.due += SECOND;
        finished = limit > 0 && next.elapsed >= limit;
      } while (!finished && time.due <= performance.now());
      change({ pace: next });
      if (finished) {
        onFinish(next);
      } else if (next.phase !== pace.phase || next.cycle !== pace.cycle) {
        onPhase(next);
      }
    }, time.due - performance.now());
    return () => clearTimeout(timer);
  }, [running, jumps, pace, pattern, limit, onPhase, onFinish]);

  // The disc moves on the native driver, one linear motion for each phase.
  const { phase, cycle } = pace;
  const second = useRef(0);
  second.current = pace.second;
  useEffect(() => {
    const time = clock.current;
    const left = running ? time.due - performance.now() : time.left;
    const spent = second.current + 1 - left / SECOND;
    breath.setValue(breathAt(phase, pattern, spent));
    if (!running) {
      return;
    }
    const motion = Animated.timing(breath, {
      toValue: breathAt(phase, pattern, pattern[phase]),
      duration: Math.max(0, pattern[phase] - spent) * SECOND,
      easing: Easing.linear,
      useNativeDriver: true
    });
    motion.start();
    return () => motion.stop();
  }, [running, jumps, phase, cycle, pattern, breath]);

  const toggle = useCallback(() => change({ paused: !paused }), [paused]);

  const jump = useCallback(
    (direction: 1 | -1) => {
      const next = step(pace, pattern, direction);
      clock.current.left = SECOND;
      clock.current.due = performance.now() + SECOND;
      change({ pace: next, jumps: jumps + 1 });
      if (!paused) {
        onPhase(next);
      }
    },
    [pace, paused, jumps, pattern, onPhase]
  );

  return { pace, paused, breath, toggle, jump };
}

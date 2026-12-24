import type { HabitsBackupAccess, HabitsImport, HabitsRead } from "waozi/habits/backup";
import type { OlderBackup } from "./older";

type Step = "working" | "done" | "failed";

// Coalesce cheap chunks without monopolizing a frame on a slower device.
export function runHabitsStep(step: () => Step): Step {
  const until = Date.now() + 5;
  for (let i = 0; i < 8; i++) {
    const state = step();
    if (state !== "working" || Date.now() >= until) return state;
  }
  return "working";
}

export function percentage(fraction: number) {
  return String(Math.min(99, Math.floor(fraction * 100))) + "%";
}

// The ZIP reader and the merge simulation both yield. Do not let either run
// to completion on the frame that receives the system file picker result.
export function previewHabits(
  source: HabitsBackupAccess,
  data: OlderBackup,
  reader?: HabitsRead
) {
  const readShare = reader ? 2 / 3 : 0;
  let plan: HabitsImport | undefined;
  function step(): "working" | "done" | "failed" {
    if (reader) {
      const state = runHabitsStep(reader.step);
      if (state !== "done") return state;
      data.habits = reader.result();
      reader = undefined;
      return data.habits ? "working" : "failed";
    }
    if (!data.habits) return "done";
    if (!plan) plan = source.planJob(data.habits, false);
    return runHabitsStep(plan.step);
  }
  return {
    step,
    progress: () => percentage(reader ? readShare * reader.progress()
      : readShare + (1 - readShare) * (plan?.progress() ?? 0)),
    result: () => plan?.added,
    stop: () => {
      reader?.stop();
      plan?.stop();
    }
  };
}

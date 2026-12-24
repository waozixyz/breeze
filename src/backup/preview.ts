import type { HabitsBackupAccess, HabitsImport, HabitsRead } from "waozi/habits/backup";
import type { OlderBackup } from "./older";

// The ZIP reader and the merge simulation both yield. Do not let either run
// to completion on the frame that receives the system file picker result.
export function previewHabits(
  source: HabitsBackupAccess,
  data: OlderBackup,
  reader?: HabitsRead
) {
  let plan: HabitsImport | undefined;
  function step(): "working" | "done" | "failed" {
    if (reader) {
      const state = reader.step();
      if (state !== "done") return state;
      data.habits = reader.result();
      reader = undefined;
      return data.habits ? "working" : "failed";
    }
    if (!data.habits) return "done";
    if (!plan) plan = source.planJob(data.habits, false);
    return plan.step();
  }
  return {
    step,
    result: () => plan?.added,
    stop: () => {
      reader?.stop();
      plan?.stop();
    }
  };
}

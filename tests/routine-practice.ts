import { print } from "ziran";
import type { LinkDay, LinkRead } from "ziran/app/links";
import { practiceEvidence } from "../src/shell/routine-practice";

function session(id: string, activity: number, local_date: number): LinkDay {
  return {
    source: 1, id, activity, local_date, started_at: 1, updated_at: 2,
    mood: 0, rounds: [1],
    details: {
      version: 1, duration_seconds: 120, repetitions: 1, start_seconds: 0,
      end_seconds: 0, cycles: 0, item: "", title: ""
    }
  };
}
const date = 20261225;
const days = [session("prior", 1, 20261224), session("sun", 2, date)];
const read: LinkRead = { status: "ok", data: { revision: "1", targets: [], days } };
if (practiceEvidence(read, "meditation", date) !== "") throw "wrong date or activity";
if (practiceEvidence(read, "sunsalutation", date) !== "sun") throw "missing round";
days.push(session("second", 1, date), session("first", 1, date));
if (practiceEvidence(read, "meditation", date) !== "first") throw "unstable receipt";
days.pop();
days.pop();
if (practiceEvidence(read, "meditation", date) !== "") throw "deleted session";
if (practiceEvidence(read, "unknown", date) !== undefined) throw "unknown activity";
read.status = "failed";
if (practiceEvidence(read, "sunsalutation", date) !== undefined) throw "stale receipt";
print("PASS Routines matches saved Practice sessions by activity and civil day");

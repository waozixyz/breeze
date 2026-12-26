import { print } from "ziran";
import { calendarDate, dayOrdinal } from "ziran/time/calendar";
import { fromLocalMinute } from "ziran/time/time";
import {
  addReminder, availableAfter, destination, originalReminders, readReminders, upcoming,
  type Reminder
} from "../src/reminders/rules";

function check(ok: boolean, what: string) {
  if (!ok) throw new Error(what);
}
export function main() {
  check(destination("habits", []) === "habits", "open Habits without a Practice schedule");
  check(!originalReminders({}).length, "no alarms without saved choices");
  let rows = originalReminders({ reminder_count: "3", reminder_0_practice: "2",
    reminder_0_hour: "0", reminder_0_enabled: "1", reminder_1_hour: "22",
    reminder_1_enabled: "0", reminder_2_hour: "24" });
  check(rows.length === 2 && !rows[1].enabled, "invalid hour and disabled alarm");
  check(destination("habits", rows) === "habits", "habits");
  check(destination("breeze-reminder-0-sunsalutation", rows) === "sunsalutation", "practice");
  check(!destination("breeze-reminder-1-whm", rows), "disabled");
  check(!destination("breeze-reminder-0-whm", rows), "old selection");
  for (let i = 0; i < 20; i++) rows = addReminder(rows);
  check(rows.length === 16, "limit");
  const changed = addReminder(rows.filter((row) => row.slot !== 3));
  check(changed[15].slot === 3 && !changed[15].enabled, "reuse only the deleted slot");
  const save = (items: Reminder[]) => JSON.stringify({ version: 1, rows: items });
  check(JSON.stringify(readReminders(save(changed))) === JSON.stringify(changed), "restart");
  check(!readReminders(save([rows[0], rows[0]])) && !readReminders("{"), "damaged settings");
  const spring = fromLocalMinute(20260308, 0);
  const fall = fromLocalMinute(20261101, 0);
  const next = upcoming(rows, 20260308, spring);
  // The queue targets the next local wall-clock midnight: a 23- or 25-hour
  // day where the host moves the clock, 24 hours where it never does.
  check(next.length === 1 &&
    next[0].at === fromLocalMinute(calendarDate(dayOrdinal(20260308) + 1), 0) * 1000,
    "spring midnight");
  check(
    upcoming(rows, 20261101, fall)[0].at ===
      fromLocalMinute(calendarDate(dayOrdinal(20261101) + 1), 0) * 1000,
    "fall midnight"
  );
  check(availableAfter(2026365, 20261231) === fromLocalMinute(20270101, 0) * 1000, "New Year");
  check(availableAfter(2024060, 20240229) === fromLocalMinute(20240301, 0) * 1000, "leap day");
  print("PASS reminder migration, edits, routing, restart and daylight saving");
}

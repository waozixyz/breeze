// Wire order matches Mesh's breezeScreens and breezeActions. Only counts leave the device.
export const screens = ["practice", "habits", "diary", "apps", "account", "lists", "radio", "lumi", "breaks", "more"];
export const counters = screens.concat([
  "open", "first", "same_day", "next_day", "within_week", "later",
  "start", "results", "exit_early", "exit_later",
  "theme", "density", "radius", "orientation", "fullscreen", "layout",
  "guide_done", "guide_skip", "backup_error", "radio_error", "report_error",
  "crash", "anr", "poll", "slow_poll"
], screens.map((screen) => "back_" + screen));

export function returnInterval(days: number) {
  if (days < 0) return "first";
  if (days === 0) return "same_day";
  if (days === 1) return "next_day";
  return days <= 7 ? "within_week" : "later";
}

export function observations(count: (event: string) => void) {
  let previous = "";
  let current = "";
  let entered = 0;
  let started = -1;
  let sample = 0;
  function frame(time: number, screen: string, running: boolean, results: boolean) {
    if (screen !== current) {
      // A quick A -> B -> A is a possible detour, not necessarily a mistake.
      if (previous && screen === previous && time - entered < 5000 && screens.includes(current)) {
        count("back_" + current);
      }
      previous = current;
      current = screen;
      entered = time;
    }
    if (running && started < 0) {
      started = time;
      count("start");
    } else if (!running && started >= 0) {
      count(results ? "results" : time - started < 30000 ? "exit_early" : "exit_later");
      started = -1;
    }
  }
  function poll(time: number, elapsed: number) {
    if (time < sample || elapsed < 0) return;
    sample = time + 5000;
    count("poll");
    if (elapsed > 50) count("slow_poll");
  }
  return { frame, poll };
}

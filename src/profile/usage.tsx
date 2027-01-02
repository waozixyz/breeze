import { createUsage, UsageSetting } from "waozi/entity/usage";
import { localDistribution } from "./distribution";
import { t } from "../i18n/locale";

import { readData, writeData, service } from "ziran";
import { now } from "ziran/time/time";
import version from "../version.txt";
import { counters, observations, returnInterval, screens } from "./usage-model";
import { listenUsage } from "./usage-events";

const device = service("breeze-device");
let current: ReturnType<typeof createUsage> | undefined;
let observer: ReturnType<typeof observations> | undefined;
let checkingExit = false;
let previousScreen = "";
let allowedScreen = "";

function reset() {
  listenUsage(undefined);
  observer = undefined;
  checkingExit = false;
  writeData("breeze", "usage-last-open", 0);
}

function usage() {
  if (!current) current = createUsage("breeze", localDistribution().edition, counters,
    { version: version.trim(), reset });
  return current;
}

export function usageFrame(time: number, screen: string, running: boolean, results: boolean) {
  const client = usage();
  if (!client.enabled.value) return;
  if (screen !== previousScreen) {
    previousScreen = screen;
    allowedScreen = screens.includes(screen) ? screen : "";
  }
  client.frame(time, allowedScreen);
  if (!observer) {
    observer = observations(client.count);
    listenUsage(client.count);
    const last = readData<number>("breeze", "usage-last-open", 0);
    const seconds = now();
    const gap = Math.floor(seconds / 86400) - Math.floor(last / 86400);
    client.count("open");
    client.count(returnInterval(last > 0 ? gap : -1));
    writeData("breeze", "usage-last-open", seconds);
    if (last > 0 && device("platform") === "android") {
      checkingExit = device("usage-exit:" + last) === "pending";
    }
  }
  if (checkingExit) {
    const reason = device("usage-exit");
    checkingExit = reason === "pending";
    if (reason === "crash" || reason === "anr") client.count(reason);
  }
  observer.frame(time, allowedScreen, running, results);
}

export function usagePoll(time: number, elapsed: number) {
  if (observer) observer.poll(time, elapsed);
}

export function ImproveBreeze(props: { locale: () => number }) {
  const text = (key: string) => t(props.locale(), key);
  return <UsageSetting usage={usage()} label={() => text("usage_title")}
    info={() => text("usage_info")} description={() => text("usage_description")}
    accept={() => text("usage_accept")} close={() => text("guests_close")} />;
}

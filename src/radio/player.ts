import { countUsage } from "../profile/usage-events";
import { readData, service, signal, writeData } from "ziran";
import { now } from "ziran/time/time";

const player = service("breeze-radio");
export const stations = ["Ambient Sleeping Pill", "a.m. ambient", "Ambient Modern"];
export const status = signal("");
export const station = signal(0);
export const volume = signal(50);
let scope = "";
let next = 0;

export function loadRadio(current: string): boolean {
  if (scope) {
    player("stop");
  }
  scope = current;
  const actual = player("status");
  if (!scope || !actual) {
    return false;
  }
  station.value = Math.max(
    0,
    Math.min(stations.length - 1, Math.floor(readData("breeze", "station-" + scope, 0)))
  );
  volume.value = Math.max(
    0,
    Math.min(100, Math.floor(readData("breeze", "volume-" + scope, 50)))
  );
  player("volume:" + volume.value);
  status.value = "stopped";
  return true;
}

export function setVolume(value: number) {
  volume.value = Math.max(0, Math.min(100, value));
  player("volume:" + volume.value);
  writeData("breeze", "volume-" + scope, volume.value);
}

export function tune(index: number) {
  station.value = index;
  writeData("breeze", "station-" + scope, index);
  status.value = player("tune:" + index) ?? "error";
  if (status.value === "error") countUsage("radio_error");
  next = now() + 1;
}

export function stopRadio() {
  status.value = player("stop") ?? "error";
}

export function pollRadio(): boolean {
  if (now() < next) {
    return false;
  }
  next = now() + 1;
  const actual = player("status") ?? "error";
  if (actual === status.value) {
    return false;
  }
  if (actual === "error") countUsage("radio_error");
  status.value = actual;
  return true;
}

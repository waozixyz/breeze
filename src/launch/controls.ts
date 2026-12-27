// What the Android launchers ask Breeze: the practice behind a widget, tile or
// shortcut tap and the chosen launcher icon. The service exists only on
// Android; everywhere else the answers stay empty and the choice stays hidden.

import { parseJson, service, signal } from "ziran";
import { isObject } from "ziran/json/json";
import { now } from "ziran/time/time";
import { accountKey } from "../navigation/launcher-state";
import { launchKey } from "./keys";

const launch = service("breeze-launch");

export const iconSupported = signal(false);
export const iconChoice = signal(0);

let absent = false;
let polled = -1;
let probed = false;

function call(request: Record<string, unknown>) {
  const raw = launch(JSON.stringify(request));
  const result = raw ? parseJson(raw).value : undefined;
  return isObject(result) ? result : undefined;
}

/** The practice a launcher tap asked for, read at most once a second. */
export function launchTarget(): string {
  const second = now();
  // Let the account load its saved home card before consuming a cold start.
  if (absent || polled === second || !accountKey()) return "";
  polled = second;
  const answer = call({ op: "take" });
  if (answer === undefined) {
    absent = true;
    return "";
  }
  const id = String(answer.id ?? "");
  // Resolve the last-card widget only after the Practice account is bound.
  return id === "-1" ? id : launchKey(id, "");
}

/** Reads the launcher icon choice once; false outside Android. */
export function readIcon(): boolean {
  if (probed) return iconSupported.value;
  probed = true;
  const answer = call({ op: "icon" });
  if (answer === undefined) return false;
  iconSupported.value = true;
  iconChoice.value = answer.icon === 1 ? 1 : 0;
  return true;
}

/** Applies one of the two icons; false when Android refuses. */
export function selectIcon(value: number): boolean {
  const answer = call({ op: "icon-select", value });
  if (answer?.state !== "ok") return false;
  iconChoice.value = answer.icon === 1 ? 1 : 0;
  return true;
}

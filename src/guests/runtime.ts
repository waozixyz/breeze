// Opens one installed guest image and runs it behind a restricted broker.
// The broker answers only the operations granted by the install record and
// keeps every metric the launcher page reports. Close is reentry safe and is
// never called from inside a guest callback.

import { parseJson, print, readData, signal, writeData } from "ziran";
import type { Element } from "ziran";
import { isObject } from "ziran/json/json";
import {
  openPinnedEmbeddedFile,
  type EmbeddedArea,
  type ExternalApp
} from "ziran/embedded-app/embedded";
import { fileLibrary } from "ziran/files/workspace";
import { reservedIds } from "./trusted";

export interface GuestRecord {
  id: string;
  name: string;
  version: string;
  sha256: string;
  size: number;
  ops: string[];
  file: string;
  installedAt: number;
  revoked?: boolean;
}

interface InstallTiming {
  downloadMs: number;
  stagingMs: number;
}

export interface GuestMetrics {
  id: string;
  install?: InstallTiming;
  openMs: number;
  viewMs: number;
  mountedMs: number;
  inputMs: number;
  actionMs: number;
  brokerCalls: number;
  declinedCalls: number;
}

const SERVICE_OP = "breeze-guest";

export const guestOpen = signal(false);

// The exact failure of the last guest action (install, open, revoke) for the
// diagnostics block, plus the service names the broker declined.
export const guestFailure = signal<{ id: string; text: string } | undefined>(undefined);
export const guestDeclined = signal<string[]>([]);

let instance: ExternalApp | undefined;
let openedId = "";
let closing = false;
let startAt = 0;
let metrics: GuestMetrics | undefined;
let pendingMetrics: string | undefined;
let pendingInputAt = -1;
let declinedNames: string[] = [];

function persistMetrics(text: string): void {
  pendingMetrics = undefined;
  writeData("breeze", "guest-metrics", text);
  // One line on Linux stdout as live evidence of the guest stages.
  print("guest-metrics " + text);
}

// Only diagnostics may wait for a frame. Snapshot at the milestone so later
// broker calls cannot change its counts. A save can confirm the input and
// record the action in one snapshot, even when an input event came first.
export function flushGuestMetrics(): void {
  if (pendingMetrics !== undefined) {
    try {
      persistMetrics(pendingMetrics);
    } catch (error) {
      noteFailure(openedId, "metrics: " + String(error));
    }
  }
}

export function noteFailure(id: string, text: string): void {
  guestFailure.value = { id, text };
}

export function clearFailure(id: string): void {
  if (guestFailure.value?.id === id) {
    guestFailure.value = undefined;
  }
}

/** The metrics and last failure shown on the launcher page. */
export function lastMetrics(): string {
  return pendingMetrics ?? readData("breeze", "guest-metrics", "");
}

// Platform support never changes at run time, so probe once per process.
let supported: boolean | undefined;

/** True when persistent guest libraries exist on this host (they do not in
    browsers, which never reach the install or open buttons). */
export function guestsSupported(): boolean {
  if (supported === undefined) {
    try {
      const library = fileLibrary("breeze-guests");
      library.close();
      supported = true;
    } catch {
      supported = false;
    }
  }
  return supported;
}

export function openGuestId(): string {
  return openedId;
}

/** The guest's projected view for one content rectangle. The first
    non-undefined projection records the view stage. */
export function guestView(area: EmbeddedArea): Element | undefined {
  if (instance === undefined) {
    return undefined;
  }
  try {
    const view = instance.view(area);
    if (view !== undefined && metrics !== undefined && metrics.viewMs < 0) {
      metrics.viewMs = Date.now() - startAt;
      pendingMetrics = JSON.stringify(metrics);
    }
    return view;
  } catch (error) {
    noteFailure(openedId, "view: " + String(error));
    return undefined;
  }
}

/** First frame tick with the guest element mounted in the page tree. */
export function noteMounted(): boolean {
  if (metrics !== undefined && metrics.mountedMs < 0 && metrics.viewMs >= 0) {
    metrics.mountedMs = Date.now() - startAt;
    persistMetrics(JSON.stringify(metrics));
    return true;
  }
  return false;
}

/** A pointer or key event over the guest area, awaiting the guest's own
    event or save call before the input stage counts as confirmed. */
function noteInput(): void {
  if (instance !== undefined) {
    pendingInputAt = Date.now();
  }
}

export function notePointer(): void {
  noteInput();
}

export function noteKey(): void {
  noteInput();
}

function confirmInput(): void {
  if (metrics === undefined || metrics.inputMs >= 0) {
    return;
  }
  metrics.inputMs =
    pendingInputAt >= 0 ? pendingInputAt - startAt : Date.now() - startAt;
  pendingMetrics = JSON.stringify(metrics);
}

function storedState(id: string): string {
  const saved = readData("breeze", "guest-data-" + id, "");
  return saved === "" ? '{"rounds":0}' : saved;
}

function decline(name: string): undefined {
  if (metrics !== undefined) {
    metrics.declinedCalls++;
  }
  if (declinedNames.indexOf(name) < 0 && declinedNames.length < 8) {
    declinedNames.push(name);
    guestDeclined.value = declinedNames;
  }
  return undefined;
}

function broker(record: GuestRecord) {
  return (name: string, request: string): string | undefined => {
    if (metrics !== undefined) {
      metrics.brokerCalls++;
    }
    if (closing || name !== SERVICE_OP || record.ops.indexOf(name) < 0) {
      return decline(name);
    }
    const parsed = parseJson(request);
    if (!parsed.ok || !isObject(parsed.value)) {
      return decline(name);
    }
    const value = parsed.value as Record<string, unknown>;
    if (value.op === "load") {
      return storedState(record.id);
    }
    if (value.op === "save" && typeof value.state === "string") {
      writeData("breeze", "guest-data-" + record.id, value.state);
      confirmInput();
      if (metrics !== undefined && metrics.actionMs < 0) {
        metrics.actionMs = Date.now() - startAt;
        pendingMetrics = JSON.stringify(metrics);
      }
      return "ok";
    }
    if (value.op === "event" && value.kind === "input") {
      confirmInput();
      return "ok";
    }
    return decline(name);
  };
}

/** Close the open guest exactly once, from host code only. */
export function closeGuest(): void {
  if (closing || instance === undefined) {
    return;
  }
  closing = true;
  try {
    instance.close();
    if (metrics !== undefined) {
      persistMetrics(JSON.stringify(metrics));
    }
  } finally {
    pendingMetrics = undefined;
    closing = false;
    instance = undefined;
    openedId = "";
    pendingInputAt = -1;
    guestOpen.value = false;
  }
}

/** Open the installed image from the private library and check its identity
    against the authenticated record before anything else may run. */
export function openGuest(
  record: GuestRecord,
  install?: { timing: InstallTiming; commit: () => void }
): string | undefined {
  if (record.revoked === true) {
    return "guest is revoked";
  }
  closeGuest();
  let library;
  try {
    library = fileLibrary("breeze-guests");
  } catch (error) {
    return "library unavailable: " + String(error);
  }
  startAt = Date.now();
  metrics = {
    id: record.id,
    install: install?.timing,
    openMs: -1,
    viewMs: -1,
    mountedMs: -1,
    inputMs: -1,
    actionMs: -1,
    brokerCalls: 0,
    declinedCalls: 0
  };
  pendingInputAt = -1;
  declinedNames = [];
  guestDeclined.value = [];
  let opened: ExternalApp | undefined;
  try {
    opened = openPinnedEmbeddedFile(
      library.root() + "/" + record.file,
      record.id,
      record.sha256,
      broker(record),
      reservedIds
    );
  } catch (error) {
    metrics = undefined;
    return "open: " + String(error);
  } finally {
    library.close();
  }
  if (opened === undefined) {
    metrics = undefined;
    return "open: loader rejected the image";
  }
  if (reservedIds.indexOf(opened.identity.id) >= 0) {
    opened.close();
    metrics = undefined;
    return "identity id is reserved";
  }
  if (opened.identity.id !== record.id) {
    opened.close();
    metrics = undefined;
    return "identity id does not match the record";
  }
  if (opened.identity.name !== record.name) {
    opened.close();
    metrics = undefined;
    return "identity name does not match the record";
  }
  // Keep the verified instance private until every fallible write succeeds.
  // In particular, a failed install must never expose an unrecorded instance.
  metrics.openMs = Date.now() - startAt;
  try {
    persistMetrics(JSON.stringify(metrics));
    if (install !== undefined) {
      install.commit();
    }
  } catch (error) {
    opened.close();
    metrics = undefined;
    return String(error);
  }
  instance = opened;
  openedId = record.id;
  guestOpen.value = true;
  guestFailure.value = undefined;
  return undefined;
}

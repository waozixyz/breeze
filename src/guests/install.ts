// Downloads, verifies and publishes catalog guests into the private library.
// The install record and its digest-named image form one pair: the new image
// is published first, then the record is updated, then the replaced image is
// removed, with a pending marker closing every crash window in between. A
// startup sweep drops images the record does not name.

import { parseJson, readData, signal, writeData } from "ziran";
import { isObject } from "ziran/json/json";
import { cancel, pollBytes, readBytes, startBytes } from "ziran/http/text";
import {
  fileLibrary,
  workspace,
  type FileWriter,
  type Workspace
} from "ziran/files/workspace";
import { now } from "ziran/time/time";
import {
  catalogFrame,
  catalogVerified,
  catalogStatus,
  guestById,
  type GuestEntry
} from "./catalog";
import {
  clearFailure,
  closeGuest,
  noteFailure,
  openGuest,
  type GuestRecord
} from "./runtime";
import { catalogUrl } from "./trusted";

const LIBRARY = "breeze-guests";
const DOWNLOAD = "breeze-guest-download";
const TEMP_NAME = "download.zx";
const CHUNK = 65536;
const DOWNLOAD_TIMEOUT = 120000;

export type InstallStage = "download" | "verify" | "size" | "publish" | "record";

export const installState = signal<
  | {
      id: string;
      stage: InstallStage;
      received: number;
      error: string;
    }
  | undefined
>(undefined);

interface ActiveDownload {
  startedAt: number;
  entry: GuestEntry;
  ticket: number;
  received: number;
  reading: boolean;
  files: Workspace;
  writer: FileWriter;
}

let active: ActiveDownload | undefined;
let swept = false;

export function installRecord(): GuestRecord | undefined {
  const saved = readData("breeze", "guest-install", "");
  if (saved === "") {
    return undefined;
  }
  const parsed = parseJson(saved);
  if (!parsed.ok || !isObject(parsed.value)) {
    return undefined;
  }
  const value = parsed.value as Record<string, unknown>;
  if (
    typeof value.id !== "string" ||
    typeof value.name !== "string" ||
    typeof value.version !== "string" ||
    typeof value.sha256 !== "string" ||
    typeof value.size !== "number" ||
    !Array.isArray(value.ops) ||
    typeof value.file !== "string" ||
    typeof value.installedAt !== "number"
  ) {
    return undefined;
  }
  return {
    id: value.id,
    name: value.name,
    version: value.version,
    sha256: value.sha256,
    size: value.size,
    ops: value.ops as string[],
    file: value.file,
    installedAt: value.installedAt,
    revoked: value.revoked === true ? true : undefined
  };
}

function writeRecord(record: GuestRecord | undefined): void {
  writeData("breeze", "guest-install", record ? JSON.stringify(record) : "");
}

export function installingId(): string {
  return active?.entry.id ?? "";
}

/** True while a catalog or image download is in flight; the shell polls
    guests.frame() whenever this holds, whatever page is open. */
export function guestsBusy(): boolean {
  return active !== undefined || catalogStatus.value.phase === "fetching";
}

/** Resolve one image URL against the catalog's own directory. */
export function imageUrl(entry: GuestEntry): string {
  const base = catalogUrl();
  const directory = base.substring(0, base.lastIndexOf("/") + 1);
  return directory + entry.file;
}

function fail(id: string, stage: InstallStage, reason: string): void {
  if (active !== undefined) {
    if (active.ticket >= 0) {
      cancel(active.ticket);
    }
    try {
      active.writer.abort();
    } catch {
      // Aborting an already-failed writer must not mask the real reason.
    }
    try {
      active.files.close();
    } catch {
      // The provider removes the temporary folder either way.
    }
    active = undefined;
  }
  const text = stage + ": " + reason;
  installState.value = undefined;
  noteFailure(id, text);
}

// A verified refresh can replace the pin or grants while a download is active.
function stillListed(entry: GuestEntry): boolean {
  const listed = guestById(entry.id);
  return listed !== undefined && JSON.stringify(listed) === JSON.stringify(entry);
}

/** Explicit user action: start the download for one catalog entry. */
export function startInstall(entry: GuestEntry): boolean {
  if (active !== undefined) {
    return false;
  }
  if (!stillListed(entry)) {
    noteFailure(entry.id, "catalog entry changed");
    return false;
  }
  reconcileImages();
  if (readData("breeze", "guest-pending", "") !== "") {
    noteFailure(entry.id, "pending image cleanup failed");
    return false;
  }
  clearFailure(entry.id);
  closeGuest();
  let files: Workspace;
  try {
    files = workspace(DOWNLOAD);
  } catch (error) {
    noteFailure(entry.id, "staging: " + String(error));
    return false;
  }
  let writer: FileWriter;
  try {
    writer = files.create(TEMP_NAME, entry.size);
  } catch (error) {
    files.close();
    noteFailure(entry.id, "staging: " + String(error));
    return false;
  }
  const startedAt = Date.now();
  const request = startBytes({
    url: imageUrl(entry),
    headers: [],
    timeout: DOWNLOAD_TIMEOUT,
    maxBytes: entry.size
  });
  if (request.state !== "started") {
    try {
      writer.abort();
    } catch {
      // Reported below.
    }
    files.close();
    noteFailure(
      entry.id,
      "download: " + (request.state === "error" ? request.error : request.state)
    );
    return false;
  }
  active = {
    startedAt,
    entry,
    ticket: request.id,
    received: 0,
    reading: false,
    files,
    writer
  };
  installState.value = {
    id: entry.id,
    stage: "download",
    received: 0,
    error: ""
  };
  return true;
}

// Write a candidate distinct from the current install even for a metadata-only
// update. The native pinned loader hashes the exact bytes it decodes. Avoid
// retaining a second copy of the entire download in the JS-compatible Hash.
function copyCandidate(
  files: Workspace,
  library: Workspace,
  name: string,
  size: number
): void {
  const staged = files.open(TEMP_NAME, size);
  try {
    const writer = library.create(name, size);
    try {
      let at = 0;
      while (at < size) {
        const chunk = staged.read(at, CHUNK);
        if (chunk.length === 0) {
          throw Error("incomplete staged image");
        }
        writer.write(chunk);
        at += chunk.length;
      }
      writer.finish();
    } catch (error) {
      writer.abort();
      throw error;
    }
  } finally {
    staged.close();
  }
}

/** The record is the commit point. Reconcile both successful and rejected
    candidates against that record, including after a process restart. */
function complete(): void {
  const download = active;
  if (download === undefined) {
    return;
  }
  const entry = download.entry;
  const received = download.received;
  if (received !== entry.size) {
    fail(entry.id, "size", "image length does not match the catalog");
    return;
  }
  const receivedAt = Date.now();
  active = undefined;
  const previous = installRecord()?.file ?? "";
  const stem = entry.id + "-" + entry.sha256;
  const name = previous === stem + ".zx" ? stem + "-update.zx" : stem + ".zx";
  const record: GuestRecord = {
    id: entry.id,
    name: entry.name,
    version: entry.version,
    sha256: entry.sha256,
    size: entry.size,
    ops: entry.ops,
    file: name,
    installedAt: now()
  };
  let stage: InstallStage = "publish";
  try {
    download.writer.finish();
    writeData("breeze", "guest-pending", JSON.stringify({ file: name, previous }));
    const library = fileLibrary(LIBRARY);
    try {
      copyCandidate(download.files, library, name, entry.size);
    } finally {
      library.close();
    }
    stage = "verify";
    const error = openGuest(record, {
      timing: {
        downloadMs: receivedAt - download.startedAt,
        stagingMs: Date.now() - receivedAt
      },
      commit: () => {
        stage = "record";
        writeRecord(record);
      }
    });
    if (error !== undefined) {
      fail(entry.id, stage, error);
      return;
    }
    installState.value = undefined;
  } catch (error) {
    fail(entry.id, stage, String(error));
  } finally {
    download.files.close();
    reconcileImages();
  }
}

function downloadFrame(): boolean {
  if (active === undefined) {
    return false;
  }
  const step = active.reading ? readBytes(active.ticket) : pollBytes(active.ticket);
  if (step.state === "pending") {
    return false;
  }
  if (step.state === "error") {
    fail(active.entry.id, "download", step.error);
    return true;
  }
  if (step.state === "cancelled") {
    fail(active.entry.id, "download", "cancelled");
    return true;
  }
  if (step.state === "bytes") {
    if (step.status !== 200) {
      fail(active.entry.id, "download", "HTTP " + step.status);
      return true;
    }
    if (step.length > active.entry.size) {
      fail(active.entry.id, "size", "image larger than the catalog");
      return true;
    }
    active.reading = true;
    return false;
  }
  if (step.state !== "chunk") {
    return false;
  }
  if (active.received + step.bytes.length > active.entry.size) {
    fail(active.entry.id, "size", "image larger than the catalog");
    return true;
  }
  try {
    active.writer.write(step.bytes);
  } catch (error) {
    fail(active.entry.id, "download", String(error));
    return true;
  }
  active.received += step.bytes.length;
  installState.value = {
    id: active.entry.id,
    stage: "download",
    received: active.received,
    error: ""
  };
  if (step.last) {
    complete();
    return true;
  }
  return false;
}

function reconcileImages(): void {
  try {
    const marker = readData("breeze", "guest-pending", "");
    if (marker === "") {
      return;
    }
    const parsed = parseJson(marker);
    if (parsed.ok && isObject(parsed.value)) {
      const value = parsed.value as Record<string, unknown>;
      const keep = installRecord()?.file ?? "";
      const library = fileLibrary(LIBRARY);
      try {
        for (const file of [value.file, value.previous]) {
          if (typeof file === "string" && file !== "" && file !== keep) {
            library.remove(file);
          }
        }
      } finally {
        library.close();
      }
    }
    writeData("breeze", "guest-pending", "");
  } catch {
    // Keep the marker for another cleanup attempt on startup.
  }
}

/** Close an installed guest and erase its image, data and record. */
export function removeGuest(id: string): void {
  if (active?.entry.id === id) {
    fail(id, "download", "cancelled");
  }
  closeGuest();
  const record = installRecord();
  if (record !== undefined && record.id === id) {
    try {
      const library = fileLibrary(LIBRARY);
      try {
        library.remove(record.file);
      } finally {
        library.close();
      }
    } catch (error) {
      noteFailure(id, "remove: " + String(error));
      return;
    }
    try {
      writeData("breeze", "guest-data-" + id, "");
    } catch {
      // Data storage may not exist; the record still clears.
    }
    writeRecord(undefined);
    reconcileImages();
  }
  clearFailure(id);
  installState.value = undefined;
}

/** Reconcile the install record with the verified catalog: a guest the
    publisher dropped is revoked (kept but disabled); a returned guest is
    enabled again. Called only after a catalog passed its signature. */
function applyCatalog(): void {
  if (active !== undefined && !stillListed(active.entry)) {
    fail(active.entry.id, "download", "catalog entry changed");
  }
  const record = installRecord();
  if (record === undefined) {
    return;
  }
  const listed = guestById(record.id);
  if (listed === undefined && record.revoked !== true) {
    closeGuest();
    writeRecord({ ...record, revoked: true });
  } else if (listed !== undefined && record.revoked === true) {
    writeRecord({ ...record, revoked: undefined });
  }
}

/** Advance the catalog, downloads and revocation sweep; true repaints. The
    shell calls this when the guests page is open or a download runs. */
export function frame(): boolean {
  if (!swept) {
    swept = true;
    // Opening a workspace sweeps abandoned staging directories.
    try {
      workspace(DOWNLOAD).close();
    } catch {
      // Persistent guests are unavailable on web hosts.
    }
    reconcileImages();
  }
  const changed = catalogFrame();
  // A repaint can also mean a network failure or an outstanding signature.
  if (changed && catalogVerified()) {
    applyCatalog();
  }
  const downloading = downloadFrame();
  return changed || downloading;
}

// Downloads, verifies and publishes catalog guests into the private library.
// The install record and its digest-named image form one pair: the new image
// is published first, then the record is updated, then the replaced image is
// removed, with a pending marker closing every crash window in between. A
// startup sweep drops images the record does not name.

import { parseJson, readData, signal, writeData } from "ziran";
import { isObject } from "ziran/json/json";
import { cancel, pollBytes, readBytes, startBytes } from "ziran/http/text";
import { createHash } from "ziran/crypto/node";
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

export type InstallStage = "download" | "sha256" | "size" | "publish" | "record";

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

/** Explicit user action: start the download for one catalog entry. */
export function startInstall(entry: GuestEntry): boolean {
  if (active !== undefined) {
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
    entry,
    ticket: request.id,
    received: 0,
    reading: false,
    files,
    writer
  };
  installState.value = { id: entry.id, stage: "download", received: 0, error: "" };
  return true;
}

/** Finish the download: hash the staged bytes, publish the digest-named
    image, update the record, then drop the replaced image and the temp. */
function complete(): void {
  const download = active;
  if (download === undefined) {
    return;
  }
  const entry = download.entry;
  const files = download.files;
  const received = download.received;
  active = undefined;
  installState.value = { id: entry.id, stage: "sha256", received, error: "" };
  /* The workspace writer publishes its bytes only on finish(); the staged
     name exists for hashing and publishing from that point on. */
  try {
    download.writer.finish();
  } catch (error) {
    files.close();
    fail(entry.id, "sha256", "staging: " + String(error));
    return;
  }
  let reader;
  try {
    reader = files.open(TEMP_NAME, entry.size);
  } catch (error) {
    files.close();
    fail(entry.id, "sha256", String(error));
    return;
  }
  const hash = createHash("sha256");
  let offset = 0;
  for (;;) {
    const chunk = reader.read(offset, CHUNK);
    if (chunk.length === 0) {
      break;
    }
    hash.update(new Uint8Array(chunk));
    offset += chunk.length;
  }
  const digest = hash.digest("hex");
  const actual = reader.size();
  reader.close();
  if (digest !== entry.sha256) {
    files.close();
    fail(entry.id, "sha256", "image digest does not match the catalog");
    return;
  }
  if (actual !== entry.size) {
    files.close();
    fail(entry.id, "size", "image length does not match the catalog");
    return;
  }
  const previous = installRecord()?.file ?? "";
  const name = entry.id + "-" + entry.sha256 + ".zx";
  let library;
  try {
    library = fileLibrary(LIBRARY);
  } catch (error) {
    files.close();
    fail(entry.id, "publish", String(error));
    return;
  }
  installState.value = { id: entry.id, stage: "publish", received, error: "" };
  writeData("breeze", "guest-pending", JSON.stringify({ file: name, previous }));
  try {
    const writer = library.create(name, entry.size);
    const staged = files.open(TEMP_NAME, entry.size);
    let at = 0;
    for (;;) {
      const chunk = staged.read(at, CHUNK);
      if (chunk.length === 0) {
        break;
      }
      writer.write(chunk);
      at += chunk.length;
    }
    staged.close();
    writer.finish();
  } catch (error) {
    files.close();
    fail(entry.id, "publish", String(error));
    return;
  }
  try {
    files.remove(TEMP_NAME);
  } catch {
    // A failed temp cleanup must not block the record.
  }
  files.close();
  installState.value = { id: entry.id, stage: "record", received, error: "" };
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
  writeRecord(record);
  if (previous !== "" && previous !== name) {
    try {
      library.remove(previous);
    } catch {
      // The startup sweep removes it when a removal failed here.
    }
  }
  writeData("breeze", "guest-pending", "");
  library.close();
  installState.value = undefined;
  const opened = openGuest(record);
  if (opened !== undefined) {
    noteFailure(entry.id, opened);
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

/** One startup sweep: drop the temp images a crash left behind and clear
    the pending marker when the record already names its image. Persistent
    libraries offer no directory listing, so the pending marker names the
    files this install could have touched. */
function sweepOrphans(): void {
  try {
    const files = workspace(DOWNLOAD);
    files.remove(TEMP_NAME);
    files.close();
  } catch {
    // No staging folder or already clean.
  }
  try {
    const marker = readData("breeze", "guest-pending", "");
    if (marker === "") {
      return;
    }
    const parsed = parseJson(marker);
    const record = installRecord();
    if (parsed.ok && isObject(parsed.value) && record !== undefined) {
      const value = parsed.value as Record<string, unknown>;
      const library = fileLibrary(LIBRARY);
      const published = typeof value.file === "string" ? value.file : "";
      const previous = typeof value.previous === "string" ? value.previous : "";
      if (published !== "" && published !== record.file) {
        library.remove(published);
      }
      if (previous !== "" && previous !== record.file) {
        library.remove(previous);
      }
      library.close();
    }
    writeData("breeze", "guest-pending", "");
  } catch {
    // Web hosts or a broken marker: never block startup.
  }
}

/** Close an installed guest and erase its image, data and record. */
export function removeGuest(id: string): void {
  closeGuest();
  const record = installRecord();
  if (record !== undefined && record.id === id) {
    try {
      const library = fileLibrary(LIBRARY);
      library.remove(record.file);
      library.close();
    } catch (error) {
      noteFailure(id, "remove: " + String(error));
    }
    try {
      writeData("breeze", "guest-data-" + id, "");
    } catch {
      // Data storage may not exist; the record still clears.
    }
    writeRecord(undefined);
    writeData("breeze", "guest-pending", "");
  }
  clearFailure(id);
  installState.value = undefined;
}

/** Reconcile the install record with the verified catalog: a guest the
    publisher dropped is revoked (kept but disabled); a returned guest is
    enabled again. Called only after a catalog passed its signature. */
function applyCatalog(): void {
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
    sweepOrphans();
  }
  const changed = catalogFrame();
  // A repaint can also mean a network failure or an outstanding signature.
  if (changed && catalogVerified()) {
    applyCatalog();
  }
  const downloading = downloadFrame();
  return changed || downloading;
}

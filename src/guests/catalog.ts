// The publisher-signed catalog of downloadable guests. The catalog and its
// signature travel over the plain text HTTP API; trust comes from the pinned
// publisher key verifying the exact catalog bytes, never from the transport.
// Everything the catalog claims (digest, size, operations, file name) is
// re-checked here before any guest may install.

import { parseJson, signal } from "ziran";
import { isObject } from "ziran/json/json";
import { start, poll } from "ziran/http/text";
import { verify } from "ziran/mldsa44/keys";
import { catalogUrl, publisherPublicKey, reservedIds, supportedOps } from "./trusted";

export interface GuestEntry {
  id: string;
  name: string;
  version: string;
  sha256: string;
  size: number;
  ops: string[];
  file: string;
}

export interface GuestCatalog {
  version: number;
  published: string;
  guests: GuestEntry[];
}

const CATALOG_TIMEOUT = 15000;
const CATALOG_MAX_BYTES = 1048576;
// A raw ML-DSA-44 signature is 2,420 bytes; the transport carries hex.
const SIGNATURE_HEX = 4840;
// One guest image may fill the portable image limit exactly.
const IMAGE_LIMIT = 64 * 1048576;

export type CatalogPhase = "idle" | "fetching" | "ready" | "failed";

// The checker rejects a union-typed property inside a signal's object
// type, so the phase stays a plain string with the same values.
export const catalogStatus = signal<{ phase: string; error: string }>({
  phase: "idle",
  error: ""
});

let guests: GuestEntry[] = [];
let published = "";

// One outstanding request at a time: the catalog first, then its signature.
let ticket = -1;
let catalogText = "";

/** The catalog location for this run, with the signature sibling resolved
    next to it (catalog.json and catalog.sig live in one directory). */
function signatureUrl(base: string): string {
  return base.endsWith(".json")
    ? base.slice(0, -".json".length) + ".sig"
    : base + ".sig";
}

function open(url: string): boolean {
  const request = start({
    url,
    method: "GET",
    headers: [],
    body: "",
    timeout: CATALOG_TIMEOUT,
    maxBytes: CATALOG_MAX_BYTES
  });
  if (request.state !== "started") {
    catalogStatus.value = {
      phase: "failed",
      error: request.state === "error" ? request.error : request.state
    };
    return false;
  }
  ticket = request.id;
  return true;
}

/** Start one background catalog refresh; a fetch already running wins. */
export function refreshCatalog(): boolean {
  if (ticket >= 0) {
    return false;
  }
  catalogText = "";
  catalogStatus.value = { phase: "fetching", error: "" };
  return open(catalogUrl());
}

function reject(error: string): boolean {
  ticket = -1;
  catalogText = "";
  catalogStatus.value = { phase: "failed", error };
  return true;
}

/** Advance the catalog and signature requests; true repaints. */
export function catalogFrame(): boolean {
  if (ticket < 0) {
    return false;
  }
  const step = poll(ticket);
  if (step.state === "pending") {
    return false;
  }
  if (step.state === "error") {
    return reject(step.error);
  }
  if (step.state !== "done") {
    return reject(step.state);
  }
  ticket = -1;
  if (catalogText === "") {
    if (step.status !== 200) {
      return reject("HTTP " + step.status);
    }
    catalogText = step.body;
    return open(signatureUrl(catalogUrl()));
  }
  const failure = verifyCatalog(catalogText, step.body);
  catalogText = "";
  if (failure !== undefined) {
    return reject(failure);
  }
  return true;
}

/** The signature covers the exact catalog bytes. Catalogs stay ASCII, so the
    decoded text equals the signed file byte for byte. */
function verifyCatalog(text: string, signature: string): string | undefined {
  for (let at = 0; at < text.length; at++) {
    if (text.charCodeAt(at) > 127) {
      return "catalog is not ASCII";
    }
  }
  const trimmed = signature.trim();
  if (!new RegExp("^[0-9a-fA-F]{" + SIGNATURE_HEX + "}$").test(trimmed)) {
    return "signature is not " + SIGNATURE_HEX + " hex characters";
  }
  const checked = verify(publisherPublicKey, text, trimmed);
  if (!checked.ok) {
    return "signature provider: " + checked.error;
  }
  if (!checked.valid) {
    return "catalog signature does not verify";
  }
  return validateCatalog(text);
}

function exactKeys(value: Record<string, unknown>, keys: string[]): boolean {
  const present = Object.keys(value);
  return (
    present.length === keys.length && keys.every((key) => present.indexOf(key) >= 0)
  );
}

function validateGuest(value: unknown, seen: string[]): GuestEntry | string {
  if (!isObject(value)) {
    return "guest entry is not an object";
  }
  const guest = value as Record<string, unknown>;
  if (!exactKeys(guest, ["id", "name", "version", "sha256", "size", "ops", "file"])) {
    return "guest entry fields";
  }
  const id = guest.id;
  if (typeof id !== "string" || !/^[a-z][a-z0-9-]{0,62}$/.test(id)) {
    return "guest id";
  }
  if (reservedIds.indexOf(id) >= 0) {
    return "guest id is reserved";
  }
  if (seen.indexOf(id) >= 0) {
    return "guest id is duplicated";
  }
  const name = guest.name;
  if (typeof name !== "string" || name.length < 1 || name.length > 128) {
    return "guest name";
  }
  const version = guest.version;
  if (typeof version !== "string" || version === "" || version.length > 32) {
    return "guest version";
  }
  const sha256 = guest.sha256;
  if (typeof sha256 !== "string" || !/^[0-9a-f]{64}$/.test(sha256)) {
    return "guest sha256";
  }
  const size = guest.size;
  if (
    typeof size !== "number" ||
    !Number.isInteger(size) ||
    size < 1 ||
    size > IMAGE_LIMIT
  ) {
    return "guest size";
  }
  const ops = guest.ops;
  if (!Array.isArray(ops)) {
    return "guest ops";
  }
  for (const op of ops) {
    if (
      typeof op !== "string" ||
      supportedOps.indexOf(op) < 0 ||
      ops.indexOf(op) !== ops.lastIndexOf(op)
    ) {
      return "guest op " + String(op);
    }
  }
  const file = guest.file;
  if (
    typeof file !== "string" ||
    !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(file) ||
    !file.endsWith(".zx")
  ) {
    return "guest file";
  }
  seen.push(id);
  return { id, name, version, sha256, size, ops, file };
}

/** Strict schema: one published version, at least one guest, no extra
    fields, every digest lowercase hex and every file a plain basename. */
function validateCatalog(text: string): string | undefined {
  const parsed = parseJson(text);
  if (!parsed.ok || !isObject(parsed.value)) {
    return "catalog JSON: " + parsed.error;
  }
  const catalog = parsed.value as Record<string, unknown>;
  if (
    !exactKeys(catalog, ["version", "published", "guests"]) ||
    catalog.version !== 1
  ) {
    return "catalog version";
  }
  if (
    typeof catalog.published !== "string" ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/.test(
      catalog.published
    )
  ) {
    return "catalog published";
  }
  if (!Array.isArray(catalog.guests) || catalog.guests.length < 1) {
    return "catalog guests";
  }
  const seen: string[] = [];
  const entries: GuestEntry[] = [];
  for (const value of catalog.guests) {
    const guest = validateGuest(value, seen);
    if (typeof guest === "string") {
      return "catalog " + guest;
    }
    entries.push(guest);
  }
  guests = entries;
  published = catalog.published;
  catalogStatus.value = { phase: "ready", error: "" };
  return undefined;
}

/** The verified entries of the last catalog that passed its signature. */
export function catalogGuests(): GuestEntry[] {
  return guests;
}

/** The ISO-8601 publication time of the verified catalog. */
export function catalogPublished(): string {
  return published;
}

export function guestById(id: string): GuestEntry | undefined {
  for (const guest of guests) {
    if (guest.id === id) {
      return guest;
    }
  }
  return undefined;
}

/** True once a catalog fetched from the pinned production base verified. */
export function catalogVerified(): boolean {
  return catalogStatus.value.phase === "ready";
}

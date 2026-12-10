import { service } from "ziran";
import { openReadOnly } from "ziran/sqlite/sqlite";
import { readLegacyRecords } from "./legacy-records";
import type { LegacyRecords } from "./legacy-records";

const source = service("breeze-legacy");

export type LegacySource =
  { status: "missing" | "failed" } | { status: "ready"; records: LegacyRecords };

export function readLegacySource(): LegacySource {
  const root = source("snapshot");
  if (root === undefined || root === "missing") {
    return { status: "missing" };
  }
  if (!root.startsWith("/")) {
    return { status: "failed" };
  }
  try {
    const db = openReadOnly(root, "snapshot.db");
    try {
      const records = db.ready() ? readLegacyRecords(db) : undefined;
      return records === undefined
        ? { status: "failed" }
        : { status: "ready", records };
    } finally {
      db.close();
    }
  } catch {
    return { status: "failed" };
  } finally {
    source("release");
  }
}

import { service } from "ziran";
import { openReadOnly } from "ziran/sqlite/sqlite";
import type { RemoteWrite } from "ziran/sync/inbox";
import { formatUtc } from "ziran/time/utc";
import { readLegacyRecords } from "./legacy-records";
import type { LegacyPhoto, LegacyRecords } from "./legacy-records";

const source = service("breeze-legacy");

export function openLegacyPhoto(user: string, photo: LegacyPhoto): string | undefined {
  const { kind, name, hash, size } = photo;
  return source("photo:" + kind + ":" + user + ":" + name + ":" + hash + ":" + size);
}

export function closeLegacyPhoto(): void {
  source("clear-photo");
}

export function readLegacyPhotoBatch(
  photo: LegacyPhoto,
  offset: number
): RemoteWrite[] {
  const encoded = source("chunks:" + offset);
  const length = Math.min(16 * 1024, photo.size - offset * 1024) * 2;
  if (encoded === undefined || encoded.length !== length) {
    return [];
  }
  const updated = formatUtc(photo.updatedAt);
  const rows: RemoteWrite[] = [];
  for (let at = 0; at < length; at += 2048) {
    const id = "cell.diary.chunk." + photo.hash + "." + (offset + at / 2048);
    rows.push({
      collection: "private.inbe.v1.cells",
      id,
      updated_at: photo.updatedAt,
      deleted_at: 0,
      document: JSON.stringify({
        key: id,
        value: encoded.slice(at, at + 2048),
        updated_at: updated
      })
    });
  }
  return rows;
}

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

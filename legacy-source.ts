import { service } from "ziran";
import { openReadOnly } from "ziran/sqlite/sqlite";
import type { RemoteWrite } from "ziran/sync/inbox";
import { formatUtc } from "ziran/time/utc";
import { readBreezeSnapshot } from "waozi/habits/legacy";
import type { LegacyHabitsBatch } from "waozi/habits/legacy";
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
  | { status: "missing" | "failed" }
  | { status: "ready"; records: LegacyRecords; habits?: LegacyHabitsBatch[] };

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
      if (records === undefined) {
        return { status: "failed" };
      }
      const habits = db.query("SELECT 1 FROM sqlite_master WHERE name='habits'", []);
      if (habits.length === 0) {
        return { status: "ready", records, habits: [] };
      }
      try {
        return {
          status: "ready",
          records,
          habits: readBreezeSnapshot(
            root,
            "snapshot.db",
            records.practice.user,
            records.practice.syncEnabled
          )
        };
      } catch {
        return { status: "ready", records };
      }
    } finally {
      db.close();
    }
  } catch {
    return { status: "failed" };
  } finally {
    source("release");
  }
}

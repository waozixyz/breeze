import type { LinkRead } from "ziran/app/links";

// Practice's persisted activity ids. A session stays on its original civil date.
export const practiceKeys = ["whm", "meditation", "sunsalutation", "patterns", "taichi", "astral_projection", "workout"];
export function practiceEvidence(read: LinkRead, key: string, date: number) {
  const activity = practiceKeys.indexOf(key);
  if (activity < 0 || read.status !== "ok" || !read.data) return undefined;
  let id = "";
  for (const row of read.data.days) {
    if (row.activity !== activity || row.local_date !== date || !row.id) continue;
    if (!id || row.id < id) id = row.id;
  }
  return id;
}

// The launch identities of 2.1.62: the four pinned shortcuts carry a practice
// number, the widget and the tile ask for the last practice with -1.

export const legacyShortcuts = ["whm", "meditation", "sunsalutation", "patterns"];

const startPrefix = "practice-start-";

/** The practice the home screen would start. */
export function homeKey(startId: string): string {
  return startId.startsWith(startPrefix) ? startId.slice(startPrefix.length) : "";
}

/** Maps a launch id to a practice key; "" means nothing to start. */
export function launchKey(id: string, startId: string): string {
  if (id === "") return "";
  if (id === "-1") return homeKey(startId);
  const index = Number(id);
  return String(index) === id && Number.isInteger(index) && index >= 0 && index < legacyShortcuts.length
    ? legacyShortcuts[index]
    : "";
}

// What Breeze asks of a browser.

// Match the document keys that Ziran migrates from localStorage. Entity holds the
// account key. The separate /home IDBFS of versions through 2.1.62 can hold one too.
const owned =
  /^ziran:(breeze|practice|habits|diary|lumi)(-[\w.-]*)?:document:(?!\.{1,2}$)[\w.-]+$/;
const notice = "ziran:breeze-cleared";

function restart(said: string): void {
  try {
    sessionStorage.setItem(notice, said);
  } catch {
    // Keep the preflight failure notice if storage became unavailable.
  } finally {
    location.reload();
  }
}

function clearLegacyDocuments(): void {
  try {
    for (const key of Object.keys(localStorage)) {
      if (owned.test(key)) localStorage.removeItem(key);
    }
  } catch {
    restart("partial");
    return;
  }
  restart("done");
}

function clear(): void {
  const opening = window.indexedDB.open("ziran-documents", 1);
  // Opening a missing database would otherwise create an empty version 1 and
  // prevent Ziran from creating its documents and meta stores on the next start.
  let absent = false;
  opening.onupgradeneeded = () => {
    absent = true;
    opening.transaction!.abort();
  };
  opening.onerror = () => {
    if (absent) clearLegacyDocuments();
    else restart("failed");
  };
  opening.onsuccess = () => {
    const db = opening.result;
    try {
      const change = db.transaction("documents", "readwrite");
      const rows = change.objectStore("documents").openCursor();
      change.onabort = () => restart("failed");
      change.oncomplete = clearLegacyDocuments;
      rows.onsuccess = () => {
        const row = rows.result;
        if (!row) return;
        if (typeof row.key === "string" && owned.test(row.key)) {
          if (!row.key.startsWith(`ziran:${row.value?.namespace}:document:`)) {
            change.abort();
            return;
          }
          row.delete();
        }
        row.continue();
      };
    } catch {
      restart("failed");
    } finally {
      db.close();
    }
  };
}

export function prepare() {
  let clearing = false;
  return {
    call(request: string): string | undefined {
      if (request === "cleared") {
        try {
          const said = sessionStorage.getItem(notice) ?? "";
          sessionStorage.removeItem(notice);
          return said;
        } catch {
          return "";
        }
      }
      if (request === "old-keys") return "";
      if (request === "clear" || request === "clear-keep-keys") {
        if (clearing) return "failed";
        try {
          // Check that the result can be reported before changing any records.
          sessionStorage.setItem(notice, "failed");
          clear();
          clearing = true;
          return "started";
        } catch {
          return "failed";
        }
      }
    },
  };
}

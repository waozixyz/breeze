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

// IDBFS keeps one database per library. Clear its records in a transaction,
// since deleting an open database would block on the app's own connection.
const libraries = [
  "/ziran/libraries/practice-music",
  "/ziran/libraries/practice-sounds",
  "/ziran/libraries/breeze-guests"
];
function clearLibrary(index: number, partial: boolean): void {
  if (index === libraries.length) {
    restart(partial ? "partial" : "done");
    return;
  }
  const next = (failed: boolean) => clearLibrary(index + 1, partial || failed);
  try {
    const opening = window.indexedDB.open(libraries[index]);
    let absent = false;
    opening.onupgradeneeded = () => {
      absent = true;
      opening.transaction!.abort();
    };
    opening.onerror = () => next(!absent);
    opening.onsuccess = () => {
      const db = opening.result;
      try {
        const change = db.transaction("FILE_DATA", "readwrite");
        change.objectStore("FILE_DATA").clear();
        change.onabort = () => next(true);
        change.oncomplete = () => next(false);
      } catch {
        next(true);
      } finally {
        db.close();
      }
    };
  } catch {
    next(true);
  }
}

function clearLegacyDocuments(): void {
  try {
    for (const key of Object.keys(localStorage)) {
      if (owned.test(key)) localStorage.removeItem(key);
    }
  } catch {
    clearLibrary(0, true);
    return;
  }
  clearLibrary(0, false);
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
  // A late result belongs only to the request that created it. The same
  // orientation can be requested again after an unlock or an account change.
  let pending: { mode: number; answer: string } | undefined;
  function lockOrientation(mode: number): string {
    pending = undefined;
    try {
      if (typeof screen === "undefined") return "";
      const orientation = screen.orientation;
      if (!orientation || typeof orientation.unlock !== "function") return "";
      if (mode === 0 || mode === 3) {
        orientation.unlock();
        return "ok";
      }
      if (typeof orientation.lock !== "function") return "";
      const request = { mode, answer: "later" };
      orientation.lock(mode === 1 ? "portrait" : "landscape").then(
        () => { request.answer = "ok"; },
        () => { request.answer = ""; }
      );
      pending = request;
      return "later";
    } catch {
      return "";
    }
  }

  return {
    call(request: string): string | undefined {
      if (request === "platform") return "web";
      if (request.startsWith("orientation:")) {
        const mode = Number(request.slice("orientation:".length));
        if (!Number.isInteger(mode) || mode < 0 || mode > 3) return "";
        return lockOrientation(mode);
      }
      if (request.startsWith("orientation-confirm:")) {
        const mode = Number(request.slice("orientation-confirm:".length));
        return pending?.mode === mode ? pending.answer : "";
      }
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
    }
  };
}

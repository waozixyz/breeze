// What Breeze asks of a browser.

// "entity" stays: it holds the key of the account.
const owned = /^(breeze|practice|habits|diary|lumi)(-|$)/;
const notice = "ziran:breeze-cleared";

// The next start says what came of it.
function restart(said: string): void {
  sessionStorage.setItem(notice, said);
  location.reload();
}

function clear(): void {
  const opening = indexedDB.open("ziran-documents");
  opening.onerror = () => restart("failed");
  opening.onsuccess = () => {
    const change = opening.result.transaction("documents", "readwrite");
    const rows = change.objectStore("documents").openCursor();
    rows.onsuccess = () => {
      const row = rows.result;
      if (row) {
        if (owned.test(row.value.namespace)) {
          row.delete();
        }
        row.continue();
      }
    };
    change.onabort = () => restart("failed");
    change.oncomplete = () => {
      for (const key of Object.keys(localStorage)) {
        const namespace = /^ziran:([^:]+):/.exec(key)?.[1];
        if (namespace !== undefined && owned.test(namespace)) {
          localStorage.removeItem(key);
        }
      }
      restart("done");
    };
  };
}

export function prepare() {
  return {
    call(request: string): string | undefined {
      if (request === "cleared") {
        const said = sessionStorage.getItem(notice) ?? "";
        sessionStorage.removeItem(notice);
        return said;
      }
      // No version up to 2.1.62 is taken over in a browser.
      if (request === "old-keys") {
        return "";
      }
      if (request === "clear" || request === "clear-keep-keys") {
        clear();
        return "started";
      }
    }
  };
}

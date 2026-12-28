import { parseJson, signal } from "ziran";
import { accountDocuments, type AccountScope } from "ziran/storage/accounts";
import {
  documents,
  type DocumentWrite,
  type DocumentVersion
} from "ziran/storage/documents";
import { accountLocal, accountSession, signedInAccount } from "waozi/entity/profile";
import { selectedScope } from "../shell/state";
import { busy } from "../backup/state";
import { apps, removeRemote, type AppId } from "./remote";

// Keep device preferences with the account key, outside both backups and the
// remote stream. Changing the preferred node must not turn sync back on.
const storage = documents("entity");
const name = "breeze-sync-v1";
const working = signal(false);
export const syncNotice = signal("");
export const syncPage = signal("");
export const syncBusy = () => working.value;
let state: ReturnType<typeof preferences> | undefined;

function preferences(scope: AccountScope, currentSession: () => boolean) {
  const local = accountDocuments(storage, { owner: scope.owner, node: "breeze" });
  const current = () =>
    currentSession() &&
    signedInAccount.value === scope.owner &&
    selectedScope()?.node === scope.node &&
    selectedScope()?.owner === scope.owner;
  let version: DocumentVersion | undefined;
  // Names of apps this version does not have stay in the saved list.
  let paused: string[] = [];
  let write: DocumentWrite | undefined;
  let next: string[] = [];
  let clear: AppId[] = [];
  let removal: ReturnType<typeof removeRemote> | undefined;
  let seen: number | undefined;
  let invalid = false;
  function finish(message: string) {
    removal?.stop();
    removal = undefined;
    write = undefined;
    working.value = false;
    syncNotice.value = message;
    return true;
  }
  function read() {
    const count = storage.changes?.();
    if ((version || invalid) && count !== undefined && count === seen) return false;
    seen = count;
    const saved = local.read(name);
    if (
      version &&
      ((saved.missing && version.missing) || (saved.ok && version.text === saved.text))
    )
      return false;
    if (version) syncPage.value = "";
    version = undefined;
    if (saved.missing) {
      version = { missing: true };
      paused = [];
    } else if (saved.ok) {
      const value = parseJson(saved.text);
      if (
        value.ok &&
        Array.isArray(value.value) &&
        value.value.every((id) => typeof id === "string")
      ) {
        version = { text: saved.text };
        paused = value.value;
      }
    }
    if (!version && invalid) return false;
    invalid = !version;
    if (invalid) syncNotice.value = "sync_unavailable";
    return true;
  }
  function save(disabled: AppId[], erase: AppId[]) {
    if (!current() || !version || busy() || working.value) return false;
    clear = erase;
    next = [
      ...apps.filter((id) => disabled.includes(id) || erase.includes(id)),
      ...paused.filter((id) => !apps.some((known) => known === id))
    ];
    write = local.writeIf(name, JSON.stringify(next), version);
    if (!write) return finish("apps_write_error");
    working.value = true;
    syncNotice.value = erase.length ? "sync_clearing" : "";
    return true;
  }
  function frame() {
    if (write) {
      if (write.failed() || write.conflict()) {
        version = undefined;
        return finish("apps_write_error");
      }
      if (!write.done()) return false;
      write = undefined;
      version = { text: JSON.stringify(next) };
      paused = next;
      if (!clear.length) return finish("sync_saved");
      // Pause first and wait for durable storage. A failed or interrupted erase
      // must not automatically send the device's copy back to the node.
      const account = accountSession()?.store.read();
      if (!account?.ok || account.keys?.accountId !== scope.owner || !current())
        return finish("sync_failed");
      removal = removeRemote(scope.node, account.keys, storage, clear, current);
      return true;
    }
    if (removal) {
      const result = removal.step();
      if (result === "done" || result === "failed")
        return finish(result === "done" ? "sync_cleared" : "sync_failed");
      return false;
    }
    return read();
  }
  return {
    current,
    frame,
    save,
    stop: () => removal?.stop(),
    ready: () => !!version,
    enabled: (id: AppId) =>
      !!version && !paused.includes(id) && (!write || !next.includes(id))
  };
}

export function syncEnabled(id: AppId) {
  return !!state && state.current() && state.enabled(id);
}

export function syncFrame() {
  let changed = false;
  if (state && !state.current()) {
    state.stop();
    state = undefined;
    syncPage.value = "";
    syncNotice.value = working.value ? "sync_failed" : "";
    working.value = false;
    changed = true;
  }
  if (!state) {
    const scope = selectedScope();
    const session = accountSession();
    if (
      accountLocal.value ||
      !scope ||
      signedInAccount.value !== scope.owner ||
      session?.owner !== scope.owner ||
      !storage.ready()
    )
      return changed;
    const account = session.store.read();
    if (!account.ok || account.keys?.accountId !== scope.owner) return changed;
    state = preferences(scope, session.current);
  }
  return state.frame() || changed;
}

export function openSync() {
  if (busy() || working.value) return;
  if (!state?.current() || !state.ready()) {
    syncNotice.value = "sync_unavailable";
    return;
  }
  syncNotice.value = "";
  syncPage.value = "settings";
}

export function saveSync(disabled: AppId[], erase: AppId[]) {
  if (working.value || !state?.current() || busy()) return;
  if (erase.length ? syncPage.value !== "confirm" : syncPage.value !== "settings")
    return;
  syncPage.value = "";
  state.save(erase.length ? apps.filter((id) => !syncEnabled(id)) : disabled, erase);
}

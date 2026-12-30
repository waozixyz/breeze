import { encodeHex } from "ziran/bytes/hex";
import { digestSha256 } from "ziran/crypto/sha256";
import { encodeUtf8 } from "ziran/text/utf8";
import { parseJson, readData, writeData } from "ziran";
import { isObject } from "ziran/json/json";
import { documents } from "ziran/storage/documents";
import { accountSync } from "waozi/entity/inbe-sync";
import { accountLocal, accountSession, signedInAccount } from "waozi/entity/profile";
import { selectedScope } from "../shell/state";
import { accountKey } from "../navigation/launcher-state";

import { accepts, choiceStore } from "./lumi-choice";

const storage = documents("entity");

function bind(owner: string, node: string) {
  const session = accountSession();
  const current = () => session?.current() === true && owner === accountKey() &&
    !accountLocal.value && selectedScope()?.owner === session.owner &&
    selectedScope()?.node === node && signedInAccount.value === session.owner;
  const digest = digestSha256(encodeUtf8(owner + "\n" + node));
  if (!digest) return undefined;
  const key = "agreement." + encodeHex(digest);
  const cached = parseJson(readData<string>("lumi", key, "")).value;
  const initial = isObject(cached) && typeof cached.value === "string" &&
    typeof cached.stamp === "number" && typeof cached.pending === "boolean" &&
    typeof cached.since === "number"
    ? { value: cached.value, stamp: cached.stamp, pending: cached.pending, since: cached.since }
    : { value: "", stamp: 0, pending: false, since: 0 };
  const choices = choiceStore(initial, (next) => {
    if (!current()) return false;
    try {
      writeData("lumi", key, JSON.stringify(next));
      return readData<string>("lumi", key, "") === JSON.stringify(next);
    } catch { return false; }
  });
  let ready = !!initial.stamp;
  let sync: ReturnType<typeof accountSync> | undefined;
  function frame() {
    if (!sync) {
      if (!current() || !storage.ready()) return;
      const account = session?.store.read();
      if (!account?.ok || !account.keys || account.keys.accountId !== session?.owner) return;
      sync = accountSync(node, account.keys, storage, choices.store, current, (failed, refreshed) => {
        if (!current() || failed || !refreshed) return;
        if (!ready && !choices.read().stamp && node === "https://api.waozi.xyz") {
          // The prior release stored a device-only choice for the default service.
          const prior = readData<string>("lumi", "chat." + owner + ".agreement", "");
          if (prior === "account-data-breeze-1" || prior === "later") choices.save(prior);
        }
        ready = true;
      }, { accepts, requirePageEnvelope: true });
      sync.request();
    }
    sync.frame();
  }
  return { current, frame, pending: () => choices.read().pending, stop: () => sync?.stop(),
    read: () => ready ? choices.read().value : undefined,
    save: (value: string) => {
      if (!current() || !choices.save(value)) return false;
      ready = true;
      sync?.request();
      return true;
    }
  };
}

let active: ReturnType<typeof bind>;
function resolve() {
  if (active && !active.current()) {
    active.stop();
    active = undefined;
  }
  const owner = accountKey();
  const scope = selectedScope();
  if (!active && owner && scope && !accountLocal.value && signedInAccount.value === scope.owner)
    active = bind(owner, scope.node);
  return active;
}
export const lumiAgreement = {
  read() {
    const node = resolve();
    if (node) return node.read();
    if (signedInAccount.value && !accountLocal.value) return undefined;
    return readData<string>("lumi", "chat." + accountKey() + ".agreement", "");
  },
  save(value: string) {
    const node = resolve();
    if (node) return node.save(value);
    if (!accountKey() || (signedInAccount.value && !accountLocal.value)) return false;
    const key = "chat." + accountKey() + ".agreement";
    try {
      writeData("lumi", key, value);
      return readData<string>("lumi", key, "") === value;
    } catch { return false; }
  }
};
export function lumiAgreementFrame(visible: boolean) {
  if (!active) return;
  if (!visible && !active.pending()) {
    active.stop();
    active = undefined;
    return;
  }
  resolve()?.frame();
}

import { clearPracticeAlarms } from "../reminders/controller";
// Clears what Breeze and the apps in it keep on this device. The account on the
// server and its key are not touched.

import { service, signal, viewport } from "ziran";
import { Platform } from "react-native";
import { Button } from "ziran/mui/material";
import { Dialog, DialogActions, DialogBody } from "ziran/ui/dialog";
import { accountOwner, accountSession } from "waozi/entity/profile";
import { toast } from "waozi/practice/embedded";
import { t } from "../i18n/locale";
import { busy } from "../backup/state";
import { syncBusy } from "../sync/settings";

let requested: ReturnType<typeof accountSession>;
const device = service("breeze-device");
const alarms = service("alarms");
const shared = device("shared-data") === "yes";
const asking = signal(false);
const said = signal("");
let signingOut: (() => { ok: boolean; error?: string } | undefined) | undefined;

export function askToClear(): void {
  if (busy() || syncBusy() || clearing()) return;
  requested = accountSession();
  said.value = "";
  asking.value = true;
}

// An old version may have left a key behind that no account here has taken over.
function keepOldKeys(): boolean {
  const session = accountSession();
  const owners = (device("old-keys") ?? "?").split("\n");
  return owners.some(
    (owner) =>
      owner !== "" &&
      (session === undefined ||
        owner === "?" ||
        (owner !== session.owner && session.store.retained(owner) === undefined))
  );
}

function erase(keepKeys: boolean): void {
  clearPracticeAlarms();
  for (const prefix of ["reminder-", "breeze-session-"]) {
    alarms(JSON.stringify({ op: "replace", prefix, alarms: [] }));
  }
  // The answer only comes when Breeze could not start again.
  if (device(keepKeys ? "clear-keep-keys" : "clear") !== "started") {
    said.value = "data_clear_failed";
  }
}

let keepKeys = false;

function clear(): void {
  asking.value = false;
  const session = accountSession();
  if (
    !requested?.current() ||
    session === undefined ||
    busy() ||
    syncBusy() ||
    clearing()
  ) {
    said.value = "data_clear_failed";
    return;
  }
  const account = session.store.read();
  if (!account.ok || (account.keys?.accountId ?? "") !== session.owner) {
    said.value =
      account.ok && account.locked ? "data_clear_locked" : "data_clear_failed";
    return;
  }
  keepKeys = keepOldKeys();
  if (session.owner === "") {
    erase(keepKeys);
  } else {
    signingOut = session.store.signOut(session.owner).poll;
  }
}

/** True while an account is signed out before its data goes. */
export function clearing(): boolean {
  return signingOut !== undefined;
}

/** Drives the clearing. True when something on the screen has changed. */
export function clearFrame(): boolean {
  if (signingOut === undefined) {
    return false;
  }
  const result = signingOut();
  if (result === undefined) {
    return false;
  }
  signingOut = undefined;
  if (result.ok) {
    erase(keepKeys);
  } else {
    said.value = result.error === "locked" ? "data_clear_locked" : "data_clear_failed";
  }
  return true;
}

const parts = ["practice", "habits", "diary", "lists", "files"];

export function ClearDataDialog(props: { locale: () => number }) {
  const text = (key: string) => t(props.locale(), key);
  return (
    <Dialog
      id="breeze-clear-data"
      label={() => text("data_clear_title")}
      open={() => asking.value}
      width={() => Math.min(420, viewport().width - 24)}
      scrollable
      onCancel={() => {
        asking.value = false;
      }}
    >
      <h2>{() => text("data_clear_title")}</h2>
      <DialogBody>
        <p>{() => text("data_clear_what")}</p>
        <ul>
          {parts.map((part) => (
            <li key={part}>{() => text("data_clear_" + part)}</li>
          ))}
        </ul>
        <p>
          {() => text(accountOwner.value ? "data_clear_account" : "data_clear_guest")}
        </p>
        {Platform.OS === "web" ? (
          <p>{() => text("data_clear_legacy")}</p>
        ) : undefined}
        {shared ? <p>{() => text("data_clear_shared")}</p> : undefined}
      </DialogBody>
      <DialogActions>
        <Button
          id="breeze-clear-data-cancel"
          onClick={() => {
            asking.value = false;
          }}
        >
          {() => text("apps_cancel_button")}
        </Button>
        <Button
          id="breeze-clear-data-confirm"
          variant="contained"
          color="error"
          onClick={clear}
        >
          {() => text("data_clear_button")}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

/** What came of it: the next start says that the data is gone. */
export function ClearDataNotice(props: { locale: () => number }) {
  const before = device("cleared");
  if (before) {
    said.value =
      before === "done"
        ? "data_cleared"
        : before === "partial"
          ? "data_cleared_partly"
          : "data_clear_failed";
  }
  return toast("breeze-data-cleared", () =>
    said.value === "" ? "" : t(props.locale(), said.value)
  );
}

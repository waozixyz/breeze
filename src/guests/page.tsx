// The launcher page for downloaded guests. One card per verified catalog
// entry plus any installed guest the publisher has since dropped. Buttons
// are explicit user actions; the shell polls the install and guest frames
// through guests.frame() while this page is open or a download runs.

import { toast } from "waozi/practice/embedded";
import { bounds, signal, type Element } from "ziran";
import { Button, Card, Typography } from "ziran/mui/material";
import { t } from "../i18n/locale";
import { catalogGuests, catalogStatus, type GuestEntry } from "./catalog";
import {
  installRecord,
  installState,
  installingId,
  removeGuest,
  startInstall
} from "./install";
import {
  closeGuest,
  guestDeclined,
  guestFailure,
  type GuestRecord,
  openGuestId,
  guestView,
  guestsSupported,
  lastMetrics,
  noteMounted,
  noteFailure,
  noteKey,
  notePointer,
  openGuest
} from "./runtime";

// The measured content box of the mounted guest view. Guests receive
// pixel coordinates only after the first layout pass reports the box.
const area = signal({ width: 0, height: 0 });

function measure(): boolean {
  const box = bounds("breeze-guest-area");
  if (box !== undefined) {
    const width = Math.floor(box.width);
    const height = Math.floor(box.height);
    if (
      width > 0 &&
      height > 0 &&
      (area.value.width !== width || area.value.height !== height)
    ) {
      area.value = { width, height };
      return true;
    }
  }
  if (box !== undefined && openGuestId() !== "" && area.value.width > 0) {
    return noteMounted();
  }
  return false;
}

function statusOf(
  entry: GuestEntry,
  record: GuestRecord | undefined
): { key: string; detail: string } {
  if (installingId() === entry.id) {
    const state = installState.value;
    const detail =
      state !== undefined && state.stage === "download" && entry.size > 0
        ? Math.min(100, Math.floor((state.received * 100) / entry.size)) + "%"
        : "";
    return { key: "guests_status_installing", detail };
  }
  if (record?.id === entry.id) {
    if (record.revoked === true) {
      return { key: "guests_status_revoked", detail: "" };
    }
    return { key: "guests_status_ready", detail: "" };
  }
  return { key: "guests_status_not_installed", detail: "" };
}

function GuestCard(props: {
  locale: number;
  entry: GuestEntry;
  record: GuestRecord | undefined;
}) {
  const text = (key: string) => t(props.locale, key);
  const entry = props.entry;
  const record = props.record;
  const installed = record?.id === entry.id;
  const revoked = installed && record?.revoked === true;
  const stale =
    installed && (record?.version !== entry.version || record?.sha256 !== entry.sha256);
  const status = statusOf(entry, record);
  const open = openGuestId() === entry.id;
  return (
    <Card variant="outlined" className="mui-stack">
      <Typography component="h3" variant="h6">
        {entry.name}
      </Typography>
      <Typography variant="body2" className="mui-text-secondary">
        {entry.version}
      </Typography>
      <Typography variant="caption">
        {text(status.key) + (status.detail ? " \u00b7 " + status.detail : "")}
      </Typography>
      {toast("breeze-guest-error-" + entry.id, () => {
        const failure = guestFailure.value;
        return failure?.id === entry.id
          ? entry.name + ": " + text("guests_status_error") + " \u00b7 " + failure.text
          : "";
      })}
      <div className="mui-row">
        {!installed ? (
          <Button variant="contained" onClick={() => startInstall(entry)}>
            {text("guests_install")}
          </Button>
        ) : undefined}
        {installed && stale && !revoked ? (
          <Button variant="contained" onClick={() => startInstall(entry)}>
            {text("guests_update")}
          </Button>
        ) : undefined}
        {installed && !revoked && !open ? (
          <Button
            variant="outlined"
            onClick={() => {
              if (record !== undefined) {
                const error = openGuest(record);
                if (error !== undefined) {
                  noteFailure(record.id, error);
                }
              }
            }}
          >
            {text("guests_open")}
          </Button>
        ) : undefined}
        {open ? (
          <Button variant="outlined" onClick={() => closeGuest()}>
            {text("guests_close")}
          </Button>
        ) : undefined}
        {installed ? (
          <Button variant="text" onClick={() => removeGuest(entry.id)}>
            {text("guests_remove")}
          </Button>
        ) : undefined}
      </div>
      {open ? (
        <div
          id="breeze-guest-area"
          className="breeze-guest-area"
          onPointerDown={() => notePointer()}
          onKeyDown={() => noteKey()}
        >
          {guestView({
            x: 0,
            y: 0,
            width: area.value.width,
            height: area.value.height
          })}
        </div>
      ) : undefined}
    </Card>
  );
}

function Diagnostics(props: { locale: number }) {
  const text = (key: string) => t(props.locale, key);
  const declined = guestDeclined.value;
  const metrics = lastMetrics();
  return (
    <Card variant="outlined" className="mui-stack">
      <Typography variant="caption">{text("guests_diagnostics")}</Typography>
      {metrics !== "" ? (
        <Typography variant="caption" className="mui-text-secondary">
          {text("guests_metrics") + ": " + metrics}
        </Typography>
      ) : undefined}
      {toast("breeze-guest-last-error", () =>
        guestFailure.value === undefined
          ? ""
          : text("guests_last_error") + ": " + guestFailure.value.text
      )}
      {declined.length > 0 ? (
        <Typography variant="caption" className="mui-text-secondary">
          {declined.join(", ")}
        </Typography>
      ) : undefined}
      {toast("breeze-guest-catalog", () =>
        catalogStatus.value.phase === "failed"
          ? "catalog: " + catalogStatus.value.error
          : ""
      )}
    </Card>
  );
}

export function Guests(props: { locale: number }): Element {
  const text = (key: string) => t(props.locale, key);
  // Browsers never gain persistent app-data libraries, so the buttons stay
  // hidden and the exact platform message replaces them.
  if (!guestsSupported()) {
    return toast("breeze-guests-unavailable", () => text("guests_unavailable"));
  }
  const record = installRecord();
  const entries = catalogGuests();
  const cards = entries.slice();
  if (record !== undefined && entries.every((entry) => entry.id !== record.id)) {
    cards.push({
      id: record.id,
      name: record.name,
      version: record.version,
      sha256: record.sha256,
      size: record.size,
      ops: record.ops,
      file: record.file
    });
  }
  return (
    <section className="mui-stack" onFrame={() => measure()}>
      {cards.map((entry) => (
        <GuestCard locale={props.locale} entry={entry} record={record} />
      ))}
      <Diagnostics locale={props.locale} />
    </section>
  );
}

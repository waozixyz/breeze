import { signal, viewport } from "ziran";
import { Dialog, DialogActions, DialogBody } from "ziran/ui/dialog";
import { Button } from "ziran/mui/material";
import { toast } from "waozi/practice/embedded";
import { t } from "../i18n/locale";
import { ProfileAbout, type AboutAction } from "./about";
import {
  appVersion,
  availableUpdate,
  openTelegram,
  telegramUrl,
  openUpdate,
  releaseUrl,
  updateSource,
  updateStatus
} from "./update";
import { openReport } from "./report";
import "./update.css";

// A browser opens an About destination itself, so the anchor keeps the
// address for middle clicks and screen readers. A device opens through the
// installer service instead.
function link(url: string, className?: string): AboutAction {
  return (action) => (
    <a id={action.id} className={className} href={url}>
      {action.label}
    </a>
  );
}

function press(open: () => void): AboutAction {
  return (action) => (
    <Button id={action.id} onClick={open}>
      {action.label}
    </Button>
  );
}

/** The About line: the running version and, on direct installs, an update
    row that opens the release page. All editions offer support. The block
    itself is the portable About component; this shell hands it the words,
    the palette variables and the platform actions. */
export function VersionLine(props: { locale: () => number }) {
  const text = (key: string) => t(props.locale(), key);
  const source = updateSource();
  const anchored = source === undefined;
  return (
    <ProfileAbout
      version={appVersion}
      updateVisible={updateStatus() === "available"}
      newer={availableUpdate()}
      labels={{
        about: text("settings_tab_about"),
        updateRow: text("update_available_row"),
        download: text("update_download"),
        reportBug: text("report_bug"),
        telegram: text("telegram_lumi")
      }}
      actions={{
        download: anchored ? link(releaseUrl) : press(openUpdate),
        report: press(() => openReport()),
        telegram: press(() => { telegramVisible.value = true; })
      }}
      theme={{
        text: "var(--mui-text)",
        secondary: "var(--mui-text-secondary)",
        divider: "var(--mui-divider)"
      }}
    />
  );
}

const telegramVisible = signal(false);

export function TelegramDialog(props: { locale: () => number }) {
  const text = (key: string) => t(props.locale(), key);
  const close = () => { telegramVisible.value = false; };
  const open = updateSource() === undefined
    ? link(telegramUrl, "breeze-telegram-link")
    : press(openTelegram);
  return (
    <Dialog id="breeze-telegram-info" open={() => telegramVisible.value} scrollable
      label={() => text("telegram_lumi")} closeLabel={() => text("guests_close")}
      width={() => Math.min(480, viewport().width - 32)} onCancel={close}>
      <h2>{text("telegram_lumi")}</h2>
      <DialogBody>
        <div className="breeze-report-body">
          <p>{text("telegram_help")}</p>
          <p>{text("telegram_tasks")}</p>
        </div>
      </DialogBody>
      <DialogActions>
        <button className="mui-text" onClick={close}>{text("guests_close")}</button>
        {open({ id: "breeze-telegram-open", label: text("telegram_open") })}
      </DialogActions>
    </Dialog>
  );
}

/** Mount once near the app shell to toast an update wherever the user is. */
export function UpdateNotice(props: { locale: () => number }) {
  return toast("breeze-update", () =>
    updateStatus() === "available" ? t(props.locale(), "update_available_toast") : ""
  );
}

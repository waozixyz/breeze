import { Button } from "ziran/mui/material";
import { toast } from "waozi/practice/embedded";
import { t } from "../i18n/locale";
import { ProfileAbout, type AboutAction } from "./about";
import {
  appVersion,
  availableUpdate,
  openSupport,
  supportUrl,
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
        reportHint: text("report_hint")
      }}
      actions={{
        download: anchored ? link(releaseUrl) : press(openUpdate),
        support: (action) => (
          <div className="mui-stack">
            {press(() => openReport())(action)}
            {(anchored ? link(supportUrl, "breeze-support-link") : press(openSupport))({
              id: "breeze-telegram", label: "Telegram"
            })}
          </div>
        )
      }}
      theme={{
        text: "var(--mui-text)",
        secondary: "var(--mui-text-secondary)",
        divider: "var(--mui-divider)"
      }}
    />
  );
}

/** Mount once near the app shell to toast an update wherever the user is. */
export function UpdateNotice(props: { locale: () => number }) {
  return toast("breeze-update", () =>
    updateStatus() === "available" ? t(props.locale(), "update_available_toast") : ""
  );
}

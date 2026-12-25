import { Button } from "ziran/mui/material";
import { toast } from "waozi/practice/embedded";
import { t } from "../i18n/locale";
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
import "./update.css";

/** The About line: the running version and, on direct installs, an update
    row that opens the release page. All editions offer support. */
export function VersionLine(props: { locale: () => number }) {
  const text = (key: string) => t(props.locale(), key);
  const source = updateSource();
  const newer = availableUpdate();
  return (
    <div className="breeze-update" id="breeze-version">
      <p>{text("settings_tab_about") + " · " + appVersion}</p>
      {updateStatus() === "available" ? (
        <div className="breeze-update-row" id="breeze-update-available">
          <span>
            {text("update_available_row") + (newer === undefined ? "" : " · " + newer)}
          </span>
          {source === undefined ? (
            <a id="breeze-update-download" href={releaseUrl}>
              {text("update_download")}
            </a>
          ) : (
            <Button id="breeze-update-download" onClick={openUpdate}>
              {text("update_download")}
            </Button>
          )}
        </div>
      ) : undefined}
      <div className="breeze-support">
        {source === undefined ? (
          <a id="breeze-report" href={supportUrl}>{text("report_bug")}</a>
        ) : (
          <Button id="breeze-report" onClick={openSupport}>{text("report_bug")}</Button>
        )}
        <p>{text("report_hint")}</p>
      </div>
    </div>
  );
}

/** Mount once near the app shell to toast an update wherever the user is. */
export function UpdateNotice(props: { locale: () => number }) {
  return toast("breeze-update", () =>
    updateStatus() === "available"
      ? t(props.locale(), "update_available_toast")
      : ""
  );
}

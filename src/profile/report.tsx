import { countUsage } from "../profile/usage-events";
import { randomId, signal, viewport } from "ziran";
import { sha256 } from "ziran/crypto/sha256";
import { encodeUtf8 } from "ziran/text/utf8";
import { Dialog, DialogActions, DialogBody } from "ziran/ui/dialog";
import { canUseLumi, sendFeedback } from "waozi/entity/profile";
import { accountKey } from "../navigation/launcher-state";
import { t } from "../i18n/locale";
import { appVersion } from "./update";

const visible = signal(false);
const draft = signal("");
const status = signal("");
const busy = signal(false);
let owner: string | undefined;
let id = "";
let request: ReturnType<typeof sendFeedback> | undefined;

function edit(value: string) {
  if (busy.value || draft.value === value) return;
  draft.value = value;
  id = "";
  status.value = "";
}

export function openReport(message = "") {
  reportFrame();
  owner = accountKey();
  if (message && message !== draft.value) edit(draft.value ? draft.value + "\n\n" + message : message);
  if (status.value === "report_sent") status.value = "";
  visible.value = true;
}

function send() {
  const message = draft.value.trim();
  if (!message || request) return;
  if (!owner || owner !== accountKey() || !canUseLumi()) {
    status.value = "report_connect";
    return;
  }
  if (encodeUtf8(message).length > 32768) {
    status.value = "report_size";
    return;
  }
  // Reuse the receipt ID if the server stored a report but its reply was lost.
  if (!id) id = sha256(randomId());
  request = sendFeedback({ id, app_id: "inbe", title: "Inner Breeze", message, context: appVersion });
  busy.value = true;
  status.value = "";
}

export function reportFrame(): boolean {
  if (owner !== undefined && owner !== accountKey()) {
    request?.cancel();
    request = undefined;
    owner = undefined;
    busy.value = visible.value = false;
    edit("");
    status.value = "";
    return true;
  }
  if (!request) return false;
  const response = request.poll();
  if (response.state === "pending") return false;
  request = undefined;
  busy.value = false;
  if (response.state === "done" && response.text === id) {
    edit("");
    status.value = "report_sent";
  } else {
    countUsage("report_error");
    status.value = "report_failed";
  }
  return true;
}

export function ReportDialog(props: { locale: () => number }) {
  const text = (key: string) => t(props.locale(), key);
  const close = () => { visible.value = false; };
  return (
    <Dialog id="breeze-feedback" open={() => visible.value} scrollable
      label={() => text("report_bug")} closeLabel={() => text("guests_close")}
      width={() => Math.min(480, viewport().width - 32)} onCancel={close}>
      <h2>{text("report_bug")}</h2>
      <DialogBody>
        <div className="breeze-report-body">
          <p>{text("report_share") + " · " + appVersion}</p>
          <textarea id="breeze-report-text" aria-label={text("report_bug")}
            value={draft.value} onInput={edit} disabled={busy.value} />
          {status.value ? <p id="breeze-report-status" role="status">{text(status.value)}</p> : undefined}
        </div>
      </DialogBody>
      <DialogActions>
        <button className="mui-text" onClick={close}>{text("guests_close")}</button>
        <button id="breeze-report-send" className="mui-filled" onClick={send}
          disabled={busy.value || !draft.value.trim()}>{text("report_send")}</button>
      </DialogActions>
    </Dialog>
  );
}

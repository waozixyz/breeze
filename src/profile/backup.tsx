// Export and import: what goes in, how far it is, and what came of it.

import { signal, viewport } from "ziran";
import { Checkbox } from "ziran/mui/checkbox";
import { Button } from "ziran/mui/material";
import { Snackbar } from "ziran/mui/snackbar";
import { filled } from "ziran/text/format";
import { Dialog, DialogActions, DialogBody } from "ziran/ui/dialog";
import {
  amount,
  busy,
  cancelBackup,
  confirmBackup,
  missing,
  notice,
  phase,
  preview,
  progress,
  saveBackup,
  selected,
  startExport,
  startImport
} from "../backup/state";
import { t } from "../i18n/locale";
import "./backup.css";

type App = "diary" | "practice" | "habits" | "lists" | "routines";

const importing = signal(false);
let again = false;
// The person closed the progress. It goes on, and Export or Import shows it again.
const hidden = signal(false);

export function openExport(): void {
  hidden.value = false;
  if (!busy()) {
    importing.value = false;
    startExport();
  }
}

export function openImport(): void {
  hidden.value = false;
  if (!busy()) {
    importing.value = true;
    startImport();
  }
}

function size(bytes: number): string {
  return bytes < 1048576
    ? String(Math.ceil(bytes / 1024)) + " KB"
    : String(Math.round(bytes / 1048576)) + " MB";
}

const asking = () => phase.value === "export" || phase.value === "import";
const running = () => phase.value === "working" || phase.value === "saving";

// An app that is not in the file, or damaged there, has -1 entries.
const has = (app: App) => preview.value[app] >= 0;
const chosen = (app: App) => has(app) && selected[app].value;
const anything = () =>
  chosen("diary") || chosen("practice") || chosen("habits") || chosen("lists") || chosen("routines");

// Good news leaves by itself. What went wrong stays until it is closed.
const done = () =>
  missing.value === 0 &&
  (notice.value === "backup_saved" ||
    notice.value === "backup_download" ||
    notice.value === "backup_imported");

export function BackupDialog(props: { locale: () => number }) {
  const text = (key: string) => t(props.locale(), key);
  const title = () => text(importing.value ? "backup_import" : "backup_export");
  const row = (app: App, name: string) => (
    <Checkbox
      id={"breeze-backup-" + app}
      label={() => text(name) + (has(app) ? " · " + String(preview.value[app]) : "")}
      checked={() => chosen(app)}
      disabled={() => !has(app)}
      onChange={(checked) => {
        selected[app].value = checked;
      }}
    />
  );
  // A button reads `disabled` once, when it is made.
  const confirm = (disabled: boolean) => (
    <Button
      id="breeze-backup-confirm"
      variant="contained"
      disabled={disabled}
      onClick={confirmBackup}
    >
      {() => text(importing.value ? "backup_import_button" : "backup_export_button")}
    </Button>
  );
  const said = () => {
    const key = notice.value;
    if (key === "") {
      return "";
    }
    const message =
      key !== "backup_imported"
        ? text(key)
        : amount.value > 0
          ? filled(text(key), amount.value)
          : text("backup_unchanged");
    return missing.value > 0
      ? message + " · " + filled(text("backup_missing"), missing.value)
      : message;
  };
  return (
    <div>
      <Dialog
        id="breeze-backup"
        label={title}
        open={asking}
        closeLabel={() => text("apps_library_close")}
        width={() => Math.min(420, viewport().width - 24)}
        scrollable
        onCancel={cancelBackup}
      >
        <h2>{title}</h2>
        <DialogBody>
          {row("diary", "apps_tab_diary")}
          <div className="breeze-backup-part" when={preview.value.photos > 0}>
            <Checkbox
              id="breeze-backup-photos"
              label={() =>
                text("backup_photos") +
                " · " +
                String(preview.value.photos) +
                " · " +
                size(preview.value.photoBytes)
              }
              checked={() => chosen("diary") && selected.photos.value}
              disabled={() => !chosen("diary")}
              onChange={(checked) => {
                selected.photos.value = checked;
              }}
            />
          </div>
          {row("practice", "apps_tab_practice")}
          <div className="breeze-backup-part" when={preview.value.tracks > 0}>
            <Checkbox
              id="breeze-backup-music"
              label={() =>
                text("backup_music") +
                " · " +
                String(preview.value.tracks) +
                " · " +
                size(preview.value.trackBytes)
              }
              checked={() => chosen("practice") && selected.music.value}
              disabled={() => !chosen("practice")}
              onChange={(checked) => {
                selected.music.value = checked;
              }}
            />
          </div>
          {row("habits", "apps_tab_habits")}
          {row("lists", "apps_tab_elist")}
          {row("routines", "apps_tab_routines")}
          <div when={importing.value && preview.value.deleted > 0}>
            <Checkbox
              id="breeze-backup-restore"
              label={() =>
                text("backup_restore") + " · " + String(preview.value.deleted)
              }
              checked={() => selected.restore.value}
              onChange={(checked) => {
                selected.restore.value = checked;
              }}
            />
          </div>
        </DialogBody>
        <DialogActions>
          <Button id="breeze-backup-cancel" onClick={cancelBackup}>
            {() => text("apps_cancel_button")}
          </Button>
          {anything() ? confirm(false) : confirm(true)}
        </DialogActions>
      </Dialog>
      <Dialog
        id="breeze-backup-ready"
        label={() => text("backup_export")}
        open={() => phase.value === "ready"}
        closedby={() => "closerequest"}
        closeLabel={() => text("apps_library_close")}
        width={() => Math.min(420, viewport().width - 24)}
        onCancel={cancelBackup}
      >
        <h2>{() => text("backup_export")}</h2>
        <DialogBody>
          <p>{() => text("backup_ready")}</p>
        </DialogBody>
        <DialogActions>
          <Button id="breeze-backup-ready-cancel" onClick={cancelBackup}>
            {() => text("apps_cancel_button")}
          </Button>
          <Button id="breeze-backup-save" variant="contained" onClick={saveBackup}>
            {() => text("apps_save_button")}
          </Button>
        </DialogActions>
      </Dialog>
      <Snackbar
        id="breeze-backup-progress"
        open={() => running() && !hidden.value}
        message={() =>
          text(importing.value ? "backup_importing" : "backup_exporting") +
          (progress.value === "" ? "" : " " + progress.value)
        }
        autoHideDuration={0}
        closeLabel={() => text("apps_library_close")}
        action={() => text("apps_cancel_button")}
        onAction={cancelBackup}
        onClose={() => {
          hidden.value = true;
        }}
      />
      <Snackbar
        id="breeze-backup-done"
        open={done}
        message={said}
        autoHideDuration={8000}
        closeLabel={() => text("apps_library_close")}
        onClose={() => {
          notice.value = "";
        }}
      />
      <Snackbar
        id="breeze-backup-problem"
        open={() => notice.value !== "" && !done()}
        message={said}
        autoHideDuration={0}
        closeLabel={() => text("apps_library_close")}
        action={() =>
          notice.value === "backup_interrupted" ? text("backup_retry") : ""
        }
        onAction={() => {
          again = true;
        }}
        onClose={() => {
          // The import may have something new to say at once, so this one goes first.
          notice.value = "";
          if (again) {
            again = false;
            openImport();
          }
        }}
      />
    </div>
  );
}

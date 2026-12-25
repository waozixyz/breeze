// The window for the data of this device, and its row in the profile.

import { signal, viewport } from "ziran";
import { Button, Stack } from "ziran/mui/material";
import { Dialog, DialogBody } from "ziran/ui/dialog";
import { accountLocal, ProfileAction, signedInAccount } from "waozi/entity/profile";
import { syncBusy } from "../sync/settings";
import { selectedScope } from "../shell/state";
import { SyncDialog, showSync } from "./sync";
import { busy } from "../backup/state";
import { t } from "../i18n/locale";
import { openExport, openImport } from "./backup";
import { askToClear, ClearDataDialog } from "./clear-data";

export { BackupDialog } from "./backup";

const opened = signal(false);

export function Data(props: { locale: () => number }) {
  const text = (key: string) => t(props.locale(), key);
  // A button reads `disabled` once, when it is made.
  const clear = (disabled: boolean) => (
    <Button
      id="breeze-data-clear"
      variant="outlined"
      fullWidth
      color="error"
      disabled={disabled}
      onClick={() => {
        opened.value = false;
        askToClear();
      }}
    >
      {() => text("data_clear")}
    </Button>
  );
  return (
    <div className="breeze-data">
      <ProfileAction
        id="breeze-data"
        label={() => text("manage_data")}
        icon={
          <svg width={24} height={24} viewBox="0 0 24 24" aria-hidden={true}>
            <path
              d="M4 6a8 3 0 0 0 16 0a8 3 0 0 0-16 0v12a8 3 0 0 0 16 0V6M4 12a8 3 0 0 0 16 0"
              fill="none"
              stroke="currentColor"
              stroke-width={2}
            />
          </svg>
        }
        onActivate={() => {
          opened.value = true;
        }}
      />
      <Dialog
        id="breeze-data-dialog"
        label={() => text("manage_data")}
        open={() => opened.value}
        closeLabel={() => text("apps_library_close")}
        width={() => Math.min(420, viewport().width - 24)}
        scrollable
        onCancel={() => {
          opened.value = false;
        }}
      >
        <h2>{() => text("manage_data")}</h2>
        <DialogBody>
          <Stack spacing={1}>
            <div when={!syncBusy()}>
              <Stack spacing={1}>
                <Button
                  id="breeze-data-export"
                  variant="outlined"
                  fullWidth
                  onClick={() => {
                    opened.value = false;
                    openExport();
                  }}
                >
                  {() => text("backup_export")}
                </Button>
                <Button
                  id="breeze-data-import"
                  variant="outlined"
                  fullWidth
                  onClick={() => {
                    opened.value = false;
                    openImport();
                  }}
                >
                  {() => text("backup_import")}
                </Button>
              </Stack>
            </div>
            <div
              when={
                !!signedInAccount.value && !accountLocal.value && !!selectedScope() && !busy() && !syncBusy()
              }
            >
              <Button
                id="breeze-data-sync"
                variant="outlined"
                fullWidth
                onClick={() => {
                  opened.value = false;
                  showSync();
                }}
              >
                {() => text("sync_apps")}
              </Button>
            </div>
            {busy() || syncBusy() ? clear(true) : clear(false)}
          </Stack>
        </DialogBody>
      </Dialog>
      <SyncDialog locale={props.locale} />
      <ClearDataDialog locale={props.locale} />
    </div>
  );
}

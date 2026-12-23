// The window for the data of this device, and its row in the profile.

import { signal, viewport } from "ziran";
import { Button } from "ziran/mui/material";
import { Dialog, DialogBody } from "ziran/ui/dialog";
import { ProfileAction } from "waozi/entity/profile";
import { t } from "../i18n/locale";
import { askToClear, ClearDataDialog } from "./clear-data";

const opened = signal(false);

export function Data(props: { locale: () => number }) {
  const text = (key: string) => t(props.locale(), key);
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
          <Button
            id="breeze-data-clear"
            variant="outlined"
            color="error"
            onClick={() => {
              opened.value = false;
              askToClear();
            }}
          >
            {() => text("data_clear")}
          </Button>
        </DialogBody>
      </Dialog>
      <ClearDataDialog locale={props.locale} />
    </div>
  );
}

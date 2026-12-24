// The launcher icon choice of 2.1.62: Android shows the row at the bottom of
// Appearance; other platforms hide the section with the service.

import { signal, viewport } from "ziran";
import { Button, Stack } from "ziran/mui/material";
import { Dialog, DialogBody } from "ziran/ui/dialog";
import { iconChoice, iconSupported, readIcon, selectIcon } from "../launch/controls";
import airPreview from "../../assets/app/icon-ink-and-air.webp";
import skyPreview from "../../assets/app/icon-sky-cradle.webp";
import { t } from "../i18n/locale";
import "./launch-ui.css";

const open = signal(false);
const failed = signal(false);
const previews = [skyPreview, airPreview];
const names = ["app_icon_sky_cradle", "app_icon_ink_and_air"];

export function LauncherIcon(props: { locale: () => number }) {
  const text = (key: string) => t(props.locale(), key);
  readIcon();
  return (
    <div className="breeze-launcher-icon" when={iconSupported.value}>
      <Button
        id="breeze-app-icon"
        variant="outlined"
        fullWidth
        onClick={() => {
          failed.value = false;
          open.value = true;
        }}
      >
        {() => text("app_icon_label")}
      </Button>
      <img
        className="breeze-launcher-current"
        src={previews[iconChoice.value]}
        alt=""
      />
      <Dialog
        id="breeze-app-icon-dialog"
        label={() => text("app_icon_label")}
        open={() => open.value}
        closeLabel={() => text("apps_library_close")}
        width={() => Math.min(420, viewport().width - 24)}
        onCancel={() => {
          open.value = false;
        }}
      >
        <h2>{() => text("app_icon_label")}</h2>
        <DialogBody>
          <Stack spacing={1}>
            <div className="breeze-launcher-choices">
              {[0, 1].map((icon) => (
                <button
                  key={icon}
                  type="button"
                  className="breeze-launcher-choice"
                  aria-pressed={iconChoice.value === icon}
                  onClick={() => {
                    if (selectIcon(icon)) {
                      open.value = false;
                    } else {
                      failed.value = true;
                    }
                  }}
                >
                  <img src={previews[icon]} alt={text(names[icon])} />
                  {text(names[icon])}
                </button>
              ))}
            </div>
            <p className="breeze-launcher-note" when={!failed.value}>
              {() => text("app_icon_hint")}
            </p>
            <p className="breeze-launcher-note" when={failed.value}>
              {() => text("app_icon_error")}
            </p>
          </Stack>
        </DialogBody>
      </Dialog>
    </div>
  );
}

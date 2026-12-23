import { signal, viewport } from "ziran";
import { Checkbox } from "ziran/mui/checkbox";
import { Button } from "ziran/mui/material";
import { Snackbar } from "ziran/mui/snackbar";
import { Switch } from "ziran/mui/switch";
import { Dialog, DialogActions, DialogBody } from "ziran/ui/dialog";
import { apps, type AppId } from "../sync/remote";
import {
  openSync,
  saveSync,
  syncEnabled,
  syncNotice,
  syncPage
} from "../sync/settings";
import { t } from "../i18n/locale";
import "./sync.css";

const disabled = signal<AppId[]>([]);
const remove = signal<AppId[]>([]);
const settings = () => syncPage.value === "settings";
const choosing = () => syncPage.value === "choose";
const confirming = () => syncPage.value === "confirm";
const close = () => {
  syncPage.value = "";
};

function change(ids: AppId[], app: AppId, included: boolean) {
  return apps.filter((id) => (id === app ? included : ids.includes(id)));
}

export function showSync() {
  disabled.value = apps.filter((id) => !syncEnabled(id));
  remove.value = [];
  openSync();
}

export function SyncDialog(props: { locale: () => number }) {
  const text = (key: string) => t(props.locale(), key);
  const label = (id: AppId) => text("apps_tab_" + (id === "lists" ? "elist" : id));
  const title = () =>
    text(settings() ? "sync_apps" : choosing() ? "sync_clear" : "sync_confirm");
  const dirty = () =>
    apps.some((id) => disabled.value.includes(id) === syncEnabled(id));
  const next = (inactive: boolean) => (
    <Button
      id="breeze-sync-next"
      disabled={inactive}
      color="error"
      variant="outlined"
      onClick={() => {
        if (remove.value.length) syncPage.value = "confirm";
      }}
    >
      {() => text("sync_review")}
    </Button>
  );
  return (
    <div>
      <Dialog
        id="breeze-sync"
        label={title}
        open={() => !!syncPage.value}
        width={() => Math.min(440, viewport().width - 24)}
        scrollable
        closeLabel={() => text("apps_library_close")}
        onCancel={close}
      >
        <h2>{title}</h2>
        <DialogBody>
          <div when={settings()}>
            <p className="breeze-sync-hint">{() => text("sync_hint")}</p>
            <div className="breeze-sync-options">
              {apps.map((id) => (
                <div key={id} className="breeze-sync-row">
                  <label htmlFor={"breeze-sync-" + id}>{() => label(id)}</label>
                  <Switch
                    id={"breeze-sync-" + id}
                    label={() => label(id)}
                    checked={() => !disabled.value.includes(id)}
                    onChange={(on) => {
                      disabled.value = change(disabled.value, id, !on);
                    }}
                  />
                </div>
              ))}
            </div>
            <div when={!dirty()}>
              <Button
                id="breeze-sync-clear"
                color="error"
                fullWidth
                variant="outlined"
                onClick={() => {
                  remove.value = [];
                  syncPage.value = "choose";
                }}
              >
                {() => text("sync_clear")}
              </Button>
            </div>
          </div>
          <div when={choosing()}>
            <Checkbox
              id="breeze-sync-all"
              label={() => text("sync_all")}
              checked={() => remove.value.length === apps.length}
              onChange={(all) => {
                remove.value = all ? [...apps] : [];
              }}
            />
            <div className="breeze-sync-options">
              {apps.map((id) => (
                <div key={id} className="breeze-sync-row">
                  <Checkbox
                    id={"breeze-remove-" + id}
                    label={() => label(id)}
                    checked={() => remove.value.includes(id)}
                    onChange={(on) => {
                      remove.value = change(remove.value, id, on);
                    }}
                  />
                </div>
              ))}
            </div>
          </div>
          <div when={confirming()}>
            <strong>{() => remove.value.map(label).join(", ")}</strong>
            <p>{() => text("sync_warning")}</p>
            <p>{() => text("sync_shared")}</p>
          </div>
        </DialogBody>
        <DialogActions>
          <Button id="breeze-sync-cancel" onClick={close}>
            {() => text("apps_cancel_button")}
          </Button>
          {settings() ? (
            <Button
              id="breeze-sync-save"
              variant="contained"
              onClick={() => saveSync(disabled.value, [])}
            >
              {() => text("apps_save_button")}
            </Button>
          ) : choosing() ? (
            remove.value.length ? (
              next(false)
            ) : (
              next(true)
            )
          ) : confirming() ? (
            <Button
              id="breeze-sync-confirm"
              color="error"
              variant="contained"
              onClick={() => {
                if (remove.value.length) saveSync([], remove.value);
              }}
            >
              {() => text("sync_clear")}
            </Button>
          ) : undefined}
        </DialogActions>
      </Dialog>
      <Snackbar
        id="breeze-sync-notice"
        open={() => !!syncNotice.value}
        message={() => (syncNotice.value ? text(syncNotice.value) : "")}
        autoHideDuration={0}
        closeLabel={() => text("apps_library_close")}
        onClose={() => {
          syncNotice.value = "";
        }}
      />
    </div>
  );
}

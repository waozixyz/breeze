import { viewport } from "ziran";
import { Button, Stack } from "ziran/mui/material";
import { Switch } from "ziran/mui/switch";
import { Slider } from "ziran/mui/slider";
import { Dialog, DialogBody } from "ziran/ui/dialog";
import { ProfileAction } from "waozi/entity/profile";
import { practiceName, toast } from "waozi/practice/embedded";
import { t } from "../i18n/locale";
import { addReminder, practices, limit, type Reminder } from "./rules";
import {
  authorize, denied, notice, rows, saveReminders, showReminders, supported, visible
} from "./controller";

export function PracticeReminders(props: { locale: () => number }) {
  const text = (key: string) => t(props.locale(), key);
  const title = () => text("notifications_reminders_section");
  function editor(item: Reminder) {
    const id = "breeze-reminder-" + item.slot;
    const current = () => rows.value.find((row) => row.slot === item.slot) ?? item;
    const name = () => practiceName(practices[current().practice], props.locale());
    const hour = () => ("0" + current().hour).slice(-2) + ":00";
    function change(next: Reminder) {
      saveReminders(rows.value.map((row) => row.slot === next.slot ? next : row));
    }
    return (
      <div key={id}>
        <div className="breeze-sync-row">
          <Button id={id + "-practice"} variant="outlined" onClick={() => {
            const row = current();
            change({ ...row, practice: (row.practice + 1) % practices.length });
          }}>{name}</Button>
          <Switch id={id + "-enabled"} label={() => name() + " · " + hour()}
            checked={() => current().enabled}
            onChange={(enabled) => change({ ...current(), enabled })} />
        </div>
        <Slider id={id + "-hour"} label={() => text("habit_reminder_label") + " · " + hour()}
          min={0} max={23} step={1} value={() => current().hour}
          onChange={(value) => change({ ...current(), hour: Math.round(Number(value)) })} />
        <Button id={id + "-delete"} color="error" onClick={() =>
          saveReminders(rows.value.filter((row) => row.slot !== item.slot))}>
          {() => text("apps_delete_button")}
        </Button>
      </div>
    );
  }
  return (
    <div when={supported.value}>
      <ProfileAction id="breeze-reminders" label={title} onActivate={showReminders}
        icon={<svg width={24} height={24} viewBox="0 0 24 24" aria-hidden={true}>
          <path d="M6 10a6 6 0 0 1 12 0v4l2 3H4l2-3zM10 20q2 2 4 0" fill="none" stroke="currentColor" stroke-width={2} />
        </svg>} />
      <Dialog id="breeze-reminders-dialog" label={title} open={() => visible.value}
        closeLabel={() => text("apps_library_close")} scrollable
        width={() => Math.min(420, viewport().width - 24)}
        onCancel={() => { visible.value = false; }}>
        <h2>{title}</h2>
        <DialogBody>
          <Stack spacing={2}>
            <div when={denied.value}>
              <Button id="breeze-reminders-allow" fullWidth onClick={authorize}>
                {() => text("reminder_allow")}
              </Button>
            </div>
            {rows.value.map(editor)}
            <div when={rows.value.length < limit}>
              <Button id="breeze-reminders-add" fullWidth variant="outlined"
                onClick={() => saveReminders(addReminder(rows.value))}>
                {() => text("reminder_add")}
              </Button>
            </div>
          </Stack>
        </DialogBody>
      </Dialog>
      {toast("breeze-reminders-notice", () => notice.value ? text(notice.value) : "")}
    </div>
  );
}

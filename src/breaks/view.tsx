import { toast } from "waozi/practice/embedded";
import { Button, Stack } from "ziran/mui/material";
import { Switch } from "ziran/mui/switch";
import { Slider } from "ziran/mui/slider";
import { viewport } from "ziran";
import { Popover } from "ziran/ui/popover";
import { t } from "../i18n/locale";
import { openPage } from "../navigation/launcher-state";
import {
  configureReminders,
  reminderAction,
  reminderEngine,
  reminderIndex,
  reminderMode,
  reminderStatus
} from "./controller";
import {
  timerNames,
  weekTotals,
  type BreakOptions,
  type TimerOptions
} from "./rules";
import "./view.css";

function update(change: (options: BreakOptions) => void): void {
  const previous = reminderEngine().options;
  const next = {
    ...previous,
    timers: previous.timers.map((entry) => ({ ...entry }))
  };
  change(next);
  configureReminders(next);
}

function duration(seconds: number): string {
  const value = Math.max(0, Math.ceil(seconds));
  return Math.floor(value / 60) + ":" + (value % 60 < 10 ? "0" : "") + (value % 60);
}

export function BreakSettingsLink(props: { locale: () => number }) {
  return (
    <Button id="breeze-break-settings" onClick={() => openPage("breaks")}>
      {t(props.locale(), "breaks_title")}
    </Button>
  );
}

export function BreakSettings(props: { locale: number }) {
  const text = (key: string) => t(props.locale, "breaks_" + key);
  const options = reminderEngine().options;
  const status = reminderStatus();
  const corrupt = status === "preferences";
  return (
    <Stack spacing={2}>
      <p>{text("description")}</p>
      {toast("breeze-break-error", () => {
        const problem = reminderStatus();
        return problem
          ? text(
              problem === "advanced"
                ? "advanced_unavailable"
                : problem === "preferences"
                  ? "preferences_error"
                  : "host_unavailable"
            )
          : "";
      })}
      <Switch
        id="breeze-break-enabled"
        label={() => text("enabled")}
        checked={() => reminderEngine().options.enabled}
        disabled={() =>
          corrupt || (!!reminderStatus() && !reminderEngine().options.enabled)
        }
        onChange={(value) =>
          update((next) => {
            next.enabled = value;
          })
        }
      />
      <Switch
        id="breeze-break-reading"
        label={() => text("reading")}
        checked={() => reminderEngine().options.reading}
        disabled={() => corrupt}
        onChange={(value) =>
          update((next) => {
            next.reading = value;
          })
        }
      />
      <section className="breeze-break-timer">
        <p>{text("temporary_modes")}</p>
        <p id="breeze-break-mode">
          {() => {
            const current = reminderEngine();
            return (
              text("mode_" + current.mode) +
              (current.mode === "normal" || current.previous === undefined
                ? ""
                : " · " +
                  duration((current.modeUntil - current.previous.elapsedMs) / 1000))
            );
          }}
        </p>
        <div className="breeze-break-actions">
          <Button
            id="breeze-break-quiet"
            disabled={!!status || !options.enabled}
            onClick={() => reminderMode("quiet")}
          >
            {text("quiet_15")}
          </Button>
          <Button
            id="breeze-break-suspend"
            disabled={!!status || !options.enabled}
            onClick={() => reminderMode("suspended")}
          >
            {text("suspend_15")}
          </Button>
          <Button
            id="breeze-break-resume"
            disabled={corrupt || reminderEngine().mode === "normal"}
            onClick={() => reminderMode("normal")}
          >
            {text("resume")}
          </Button>
        </div>
      </section>
      <Switch
        id="breeze-break-micro-counts"
        label={() => text("micro_counts")}
        checked={() => reminderEngine().options.microCounts}
        disabled={() => corrupt}
        onChange={(value) =>
          update((next) => {
            next.microCounts = value;
          })
        }
      />
      {options.block > 0 ? (
        <Switch
          id="breeze-break-block"
          label={() => text("block")}
          checked={() => reminderEngine().options.block > 0}
          disabled={() => corrupt}
          onChange={(value) => {
            if (!value) {
              update((next) => {
                next.block = 0;
              });
            }
          }}
        />
      ) : undefined}
      {options.sounds ? (
        <Switch
          id="breeze-break-sounds"
          label={() => text("sounds")}
          checked={() => reminderEngine().options.sounds}
          disabled={() => corrupt}
          onChange={(value) => {
            if (!value) {
              update((next) => {
                next.sounds = false;
              });
            }
          }}
        />
      ) : undefined}
      {timerNames.map((name, index) => {
        const entry = options.timers[index];
        const slider = (
          key: string,
          field: keyof TimerOptions,
          min: number,
          max: number
        ) => (
          <Slider
            id={"breeze-break-" + name + "-" + key}
            label={() =>
              text(key) + " · " + String(reminderEngine().options.timers[index][field])
            }
            min={min}
            max={max}
            step={1}
            disabled={() => corrupt}
            value={() => Number(reminderEngine().options.timers[index][field])}
            onChange={(value) =>
              update((next) => {
                (next.timers[index] as unknown as Record<string, number>)[field] =
                  Number(value);
              })
            }
          />
        );
        return (
          <section className="breeze-break-timer" key={name}>
            <h2>{text(name)}</h2>
            <Switch
              id={"breeze-break-" + name + "-enabled"}
              label={() => text("timer_enabled")}
              checked={() => reminderEngine().options.timers[index].enabled}
              disabled={() => corrupt}
              onChange={(value) =>
                update((next) => {
                  next.timers[index].enabled = value;
                })
              }
            />
            {slider(
              "limit",
              "limit",
              index === 0 ? 60 : index === 1 ? 600 : 3600,
              index === 0 ? 1800 : index === 1 ? 14400 : 86400
            )}
            {index < 2
              ? slider(
                  "duration",
                  "duration",
                  index === 0 ? 5 : 60,
                  index === 0 ? 120 : 1800
                )
              : undefined}
            {slider("postpone", "postpone", 60, 1800)}
            {slider("max_prompts", "maxPrompts", 0, 10)}
            <Switch
              id={"breeze-break-" + name + "-skip"}
              label={() => text("show_skip")}
              checked={() => reminderEngine().options.timers[index].showSkip}
              disabled={() => corrupt}
              onChange={(value) =>
                update((next) => {
                  next.timers[index].showSkip = value;
                })
              }
            />
            <Switch
              id={"breeze-break-" + name + "-postpone-toggle"}
              label={() => text("show_postpone")}
              checked={() => reminderEngine().options.timers[index].showPostpone}
              disabled={() => corrupt}
              onChange={(value) =>
                update((next) => {
                  next.timers[index].showPostpone = value;
                })
              }
            />
            <p>
              {text("next") +
                " " +
                duration(entry.limit - reminderEngine().timers[index].active / 1000)}
            </p>
            <p id={"breeze-break-week-" + name}>
              {() => {
                const stats = weekTotals(reminderEngine(), index);
                return stats
                  ? text("week_stats") +
                      " " +
                      stats.taken +
                      " / " +
                      stats.skipped +
                      " / " +
                      stats.postponed
                  : text("no_data");
              }}
            </p>
          </section>
        );
      })}
      <Button
        id="breeze-break-rest"
        disabled={
          !!status ||
          !options.enabled ||
          !options.timers[1].enabled ||
          reminderEngine().mode !== "normal"
        }
        onClick={() => reminderAction("rest")}
      >
        {text("rest_now")}
      </Button>
    </Stack>
  );
}

export function BreakNotice(props: { locale: () => number }) {
  return (
    <Popover
      id="breeze-break-notice"
      className="breeze-break-notice"
      open={() => reminderIndex() >= 0}
      persistent
      width={() => Math.max(1, Math.min(640, viewport().width - 32))}
      position={() => ({ x: 16, y: 16 })}
    >
      <BreakNoticeBody locale={props.locale} />
    </Popover>
  );
}

function BreakNoticeBody(props: { locale: () => number }) {
  const index = () => Math.max(0, reminderIndex());
  const options = () => reminderEngine().options.timers[index()];
  const current = () => reminderEngine().timers[index()];
  const text = (key: string) => t(props.locale(), "breaks_" + key);
  return (
    <div role="dialog" aria-label={() => text(timerNames[index()])}>
      <h2>{() => text(timerNames[index()])}</h2>
      <p>
        {() =>
          text(
            current().state === "prompting"
              ? "due"
              : index() === 2
                ? "daily_due"
                : "resting"
          )
        }
      </p>
      {current().state === "breaking" && index() < 2 ? (
        <div id="breeze-break-countdown">
          {() =>
            duration(
              options().duration -
                Math.max(0, (reminderEngine().previous?.idleMs ?? 0) / 1000 - 1)
            )
          }
        </div>
      ) : undefined}
      <div className="breeze-break-actions">
        {current().state === "prompting" ? (
          <div>
            <Button id="breeze-break-start" onClick={() => reminderAction("start")}>
              {() => text("start")}
            </Button>
          </div>
        ) : undefined}
        {index() === 2 ? (
          <div>
            <Button id="breeze-break-done" onClick={() => reminderAction("done")}>
              {() => text("done")}
            </Button>
          </div>
        ) : undefined}
        {options().showPostpone ? (
          <div>
            <Button
              id="breeze-break-postpone"
              onClick={() => reminderAction("postpone")}
            >
              {() => text("later")}
            </Button>
          </div>
        ) : undefined}
        {options().showSkip ? (
          <div>
            <Button id="breeze-break-skip" onClick={() => reminderAction("skip")}>
              {() => text("skip")}
            </Button>
          </div>
        ) : undefined}
      </div>
    </div>
  );
}

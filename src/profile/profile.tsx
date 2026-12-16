// Composes the Breeze launcher and the selected embedded page.
import { Stack } from "ziran/mui/material";
import { service } from "ziran/host/host";
import { Appearance, customAccent, resetDesign } from "./appearance";
import { Radio } from "../radio/view";
import { Library } from "../library/view";
import { Lists } from "../lists/view";
import { Guests } from "../guests/page";

import { viewport, type Element } from "ziran";
import { practiceBack } from "waozi/practice/embedded";
import { Launcher, leaveEditing } from "../navigation/launcher";
import { openPage, page, pins, title } from "../navigation/launcher-state";
import { leaveLumi, Lumi } from "../shell/lumi";
import {
  cancelAccount,
  ProfileScreen,
  type AchievementRegistry
} from "waozi/entity/profile";
import { habitsBack, type HabitsTabSession } from "waozi/habits/embedded";

export function pageBack(tab: string): boolean {
  if (tab === "habits") {
    return habitsBack();
  }
  if (tab === "practice") {
    return practiceBack();
  }
  if (tab !== "profile") {
    return false;
  }
  if (page.value === "apps") {
    return leaveEditing();
  }
  if (page.value === "account") {
    if (accountBack?.()) {
      return true;
    }
    cancelAccount();
  }
  openPage("apps");
  return true;
}

// A profile visit owns its nested dialogs. Recreating them on the next frame
// discards the username tap before the public ID can be displayed.
let accountPage: Element | undefined;
let accountBack: (() => boolean) | undefined;
const playBilling = service("play-billing");

export function Profile(props: {
  active: () => boolean;
  locale: () => number;
  habits: HabitsTabSession;
  achievements: AchievementRegistry;
}) {
  const locale = props.locale();
  const current = page.value;
  if (!props.active() || current !== "lumi") {
    leaveLumi();
  }
  if (!props.active() || current !== "account") {
    accountPage = undefined;
    accountBack = undefined;
  }
  if (!props.active()) {
    return <div className="breeze-pages" />;
  }
  if (current === "lumi") {
    return <Lumi locale={locale} habits={props.habits} />;
  }
  if (current === "account") {
    if (accountPage === undefined) {
      // Re-evaluate appearance controls inside the cached profile so controlled
      // Material inputs receive the current selection on every change.
      accountPage = (
        <ProfileScreen
          active={() => props.active() && page.value === "account"}
          onBack={() => openPage("apps")}
          locale={props.locale}
          achievements={props.achievements}
          dew={{
            app: "breeze",
            // A registered Play provider stays on Play even if it reports an
            // error. Offline hosts use the shared direct purchase controls.
            edition: playBilling("state") === undefined ? "direct" : "gplay",
            storage: true,
            registerBack: (back) => {
              accountBack = back;
            }
          }}
          onAppearanceReset={resetDesign}
          customAccent={customAccent}
          appearanceOptions={<div>{Appearance({ locale: props.locale })}</div>}
          unlocked={(app) =>
            app === "practice" ||
            (app === "habits" && props.habits.archive.scope() !== undefined)
          }
        />
      );
    }
    return <div className="breeze-pages">{accountPage}</div>;
  }
  const width = Math.max(
    1,
    Math.min(current === "apps" ? 840 : 680, viewport().width - 32)
  );
  return (
    <div className="breeze-pages">
      <section
        key={current}
        className="breeze-hub"
        style={"width:" + width + "px"}
      >
        {current === "apps" ? (
          <Launcher locale={locale} />
        ) : (
          <Stack spacing={2}>
            {pins.value.includes(current) ? (
              <header className="breeze-title-bar">
                <h1>{title(locale, current)}</h1>
              </header>
            ) : undefined}
            {current === "radio" ? <Radio locale={locale} /> : undefined}
            {current === "library" ? <Library locale={locale} /> : undefined}
            {current === "lists" ? <Lists locale={locale} /> : undefined}
            {current === "guests" ? <Guests locale={locale} /> : undefined}
          </Stack>
        )}
      </section>
    </div>
  );
}

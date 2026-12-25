import { PracticeReminders } from "../reminders/view";
// Composes the Breeze launcher and the selected embedded page.
import { Stack } from "ziran/mui/material";
import { localDistribution } from "./distribution";
import { Appearance, customAccent, resetDesign } from "./appearance";
import { BadgeGallery } from "./badge-gallery";
import { Data } from "./data";
import { Radio } from "../radio/view";
import { PageHeader } from "../navigation/page-header";
import { MoreApps } from "../navigation/more-apps";
import { Lists } from "../lists/view";
import { Guests } from "../guests/page";
import { BreakSettings, BreakSettingsLink } from "../breaks/view";
import { VersionLine } from "./update-view";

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
    if (accountPage !== undefined) props.achievements.close();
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
          appName="Inner Breeze"
          active={() => props.active() && page.value === "account"}
          onBack={() => openPage("apps")}
          locale={props.locale}
          dew={{
            app: "breeze",
            purchaseApp: "inbe",
            edition: localDistribution().edition,
            waltPay: localDistribution().waltPay,
            storage: true,
            registerBack: (back) => {
              accountBack = back;
            }
          }}
          actions={
            <div className="breeze-profile-actions">
              <BadgeGallery
                registry={props.achievements}
                locale={props.locale}
                active={() => props.active() && page.value === "account"}
              />
              <Data locale={props.locale} />
              <PracticeReminders locale={props.locale} />
            </div>
          }
          footer={<VersionLine locale={props.locale} />}
          onAppearanceReset={resetDesign}
          customAccent={customAccent}
          appearanceOptions={
            <div>
              {Appearance({ locale: props.locale })}
              <BreakSettingsLink locale={props.locale} />
            </div>
          }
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
      <section key={current} className="breeze-hub" style={"width:" + width + "px"}>
        {current === "apps" ? (
          <Launcher locale={locale} />
        ) : (
          <Stack spacing={2}>
            {pins.value.includes(current) ? (
              <header className="breeze-title-bar">
                <PageHeader
                  title={title(locale, current)}
                  color="currentColor"
                  divider="var(--mui-divider)"
                />
              </header>
            ) : undefined}
            {current === "radio" ? <Radio locale={locale} /> : undefined}
            {current === "more" ? <MoreApps locale={locale} /> : undefined}
            {current === "lists" ? <Lists locale={locale} /> : undefined}
            {current === "guests" ? <Guests locale={locale} /> : undefined}
            {current === "breaks" ? <BreakSettings locale={locale} /> : undefined}
          </Stack>
        )}
      </section>
    </div>
  );
}

// Composes the Breeze launcher and the selected embedded page.
import { Button, Card, IconButton, Stack } from "ziran/mui/material";
import { Appearance, customAccent, resetDesign } from "./appearance";
import { Radio } from "./radio/view";
import { Library } from "./library/view";
import { Lists } from "./lists/view";

import { viewport, type Element } from "ziran";
import { practiceBack } from "waozi/practice/embedded";
import { Launcher, leaveEditing } from "./launcher";
import { openPage, page, pins, title, word } from "./launcher-state";
import { Lumi } from "./lumi";
import {
  cancelAccount,
  ProfileAction,
  ProfileScreen,
  type AchievementRegistry
} from "waozi/entity/profile";
import {
  HabitsArchiveIcon,
  habitsBack,
  type HabitsTabSession
} from "waozi/habits/embedded";
import { languageCode, t } from "./locale";
import { guideReplay } from "./state";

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
    cancelAccount();
  }
  openPage("apps");
  return true;
}

// A profile visit owns its nested dialogs. Recreating them on the next frame
// discards the username tap before the public ID can be displayed.
let accountPage: Element | undefined;

export function Profile(props: {
  active: () => boolean;
  locale: () => number;
  habits: HabitsTabSession;
  openArchive: () => void;
  openPractice: () => void;
  achievements: AchievementRegistry;
  practicePreference: () => Element;
}) {
  const locale = props.locale();
  const current = page.value;
  if (!props.active() || current !== "account") {
    accountPage = undefined;
  }
  if (!props.active()) {
    return <div className="breeze-pages" />;
  }
  if (current === "lumi") {
    return <Lumi locale={locale} habits={props.habits} />;
  }
  const text = (key: string) => word(props.locale(), key);
  function guide() {
    props.openPractice();
    openPage("practice");
    guideReplay();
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
          pictureApp="breeze"
          onAppearanceReset={resetDesign}
          customAccent={customAccent}
          appearanceOptions={<div>{Appearance({ locale: props.locale })}</div>}
          unlocked={(app) =>
            app === "breeze" ||
            (app === "habits" && props.habits.archive.scope() !== undefined)
          }
          actions={
            <div>
              <ProfileAction
                id="habits-archive"
                label={() => props.habits.archive.label(languageCode(props.locale()))}
                when={() => props.habits.archive.scope() !== undefined}
                icon={<HabitsArchiveIcon />}
                onActivate={props.openArchive}
              />
              <ProfileAction
                id="breeze-settings"
                label={() => text("settings_title")}
                onActivate={() => openPage("settings")}
              />
              <ProfileAction
                id="breeze-guide-again"
                label={() => t(props.locale(), "breeze_guide_again")}
                onActivate={guide}
              />
            </div>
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
            <header className="breeze-title-bar">
              {pins.value.includes(current) ? undefined : (
                <IconButton
                  aria-label={text("back_button")}
                  title={text("back_button")}
                  onClick={() => openPage("apps")}
                >
                  <svg viewBox="0 0 24 24" width={24} height={24} aria-hidden={true}>
                    <path
                      d="M20 12H4M11 5L4 12L11 19"
                      fill="none"
                      stroke="currentColor"
                      stroke-width={2}
                      stroke-linecap="round"
                      stroke-linejoin="round"
                    />
                  </svg>
                </IconButton>
              )}
              <h1>{title(locale, current)}</h1>
            </header>
            {current === "settings" ? (
              <Card variant="outlined" className="mui-stack">
                <Button variant="outlined" onClick={() => openPage("account")}>
                  {title(locale, "account")}
                </Button>
                {props.practicePreference()}
                <Button onClick={guide}>{t(locale, "breeze_guide_again")}</Button>
              </Card>
            ) : undefined}
            {current === "radio" ? <Radio locale={locale} /> : undefined}
            {current === "library" ? <Library locale={locale} /> : undefined}
            {current === "lists" ? <Lists locale={locale} /> : undefined}
          </Stack>
        )}
      </section>
    </div>
  );
}

import { Radio } from "./radio/view";
// Composes the Breeze launcher and the selected embedded page.
import { Library } from "./library/view";
import { Lists } from "./lists/view";

import { viewport, type Element } from "ziran";
import { practiceBack } from "waozi/practice/embedded";
import { Launcher } from "./launcher";
import {
  openPage,
  page,
  title,
  word,
  navigationTop,
  grid,
  pins,
  updateLayout
} from "./launcher-state";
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
  if (tab !== "profile" || page.value === "apps") {
    return false;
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
      accountPage = (
        <ProfileScreen
          active={() => props.active() && page.value === "account"}
          onBack={() => openPage("apps")}
          locale={props.locale}
          achievements={props.achievements}
          pictureApp="breeze"
          onAppearanceReset={() => updateLayout(pins.value, grid.value, false)}
          appearanceOptions={
            <div className="breeze-placement">
              <h3>{t(props.locale(), "navigation_placement")}</h3>
              <div className="entity-look-options">
                <button
                  id="breeze-nav-bottom"
                  type="button"
                  aria-pressed={!navigationTop.value}
                  onClick={() => updateLayout(pins.value, grid.value, false)}
                >
                  {t(props.locale(), "navigation_bottom")}
                </button>
                <button
                  id="breeze-nav-top"
                  type="button"
                  aria-pressed={navigationTop.value}
                  onClick={() => updateLayout(pins.value, grid.value, true)}
                >
                  {t(props.locale(), "navigation_top")}
                </button>
              </div>
            </div>
          }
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
          <div className="breeze-column">
            <header className="breeze-row">
              <button
                className="hub-icon"
                aria-label={text("back_button")}
                onClick={() => openPage("apps")}
              >
                ←
              </button>
              <h1>{title(locale, current)}</h1>
            </header>
            {current === "settings" ? (
              <section className="breeze-column">
                <button className="hub-button" onClick={() => openPage("account")}>
                  {title(locale, "account")}
                </button>
                {props.practicePreference()}
                <button className="hub-button" onClick={guide}>
                  {t(locale, "breeze_guide_again")}
                </button>
              </section>
            ) : undefined}
            {current === "radio" ? <Radio locale={locale} /> : undefined}
            {current === "library" ? <Library locale={locale} /> : undefined}
            {current === "lists" ? <Lists locale={locale} /> : undefined}
          </div>
        )}
      </section>
    </div>
  );
}

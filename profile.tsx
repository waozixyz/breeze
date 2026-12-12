import { Radio } from "./radio/view";
// Composes the Breeze launcher and the selected embedded page.
import { Library } from "./library/view";
import { Lists } from "./lists/view";

import { viewport, type Element } from "ziran";
import { openPracticeSection, practiceBack } from "waozi/practice/embedded";
import { Launcher } from "./launcher";
import { openPage, page, title, word } from "./launcher-state";
import { Lumi } from "./lumi";
import { cancelAccount, ProfileAction, ProfileScreen } from "waozi/entity/profile";
import { HabitsArchiveIcon, type HabitsTabSession } from "waozi/habits/embedded";
import { languageCode, t } from "./locale";
import { guideReplay } from "./state";

export function pageBack(tab: string): boolean {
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

export function Profile(props: {
  active: () => boolean;
  locale: () => number;
  habits: HabitsTabSession;
  openArchive: () => void;
  openPractice: () => void;
  practicePreference?: Element;
}) {
  const locale = props.locale();
  const current = page.value;
  if (props.active() && current === "lumi") {
    return <Lumi locale={locale} habits={props.habits} />;
  }
  const text = (key: string) => word(locale, key);
  function guide() {
    props.openPractice();
    openPage("practice");
    guideReplay();
  }
  function section(name: "history" | "achievements") {
    openPracticeSection(name);
    openPage("practice");
  }
  const width = Math.max(
    1,
    Math.min(current === "apps" ? 840 : 680, viewport().width - 32)
  );
  return (
    <div className="breeze-pages">
      {props.active() && current !== "account" ? (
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
                  {props.practicePreference}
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
      ) : undefined}
      {props.active() && current === "account" ? (
        <ProfileScreen
          active={() => props.active() && page.value === "account"}
          onBack={() => openPage("apps")}
          locale={props.locale}
          pictureApp="breeze"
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
                id="breeze-history"
                label={() => text("practice_history")}
                onActivate={() => section("history")}
              />
              <ProfileAction
                id="breeze-achievements"
                label={() => text("achievements_title")}
                onActivate={() => section("achievements")}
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
      ) : undefined}
    </div>
  );
}

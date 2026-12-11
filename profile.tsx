// The shared Entity account tab.

import type { Element } from "ziran";
import { ProfileAction, ProfileScreen } from "waozi/entity/profile";
import { HabitsArchiveIcon, type HabitsTabSession } from "waozi/habits/embedded";
import { languageCode, t } from "./locale";
import { guideReplay, selectTab } from "./state";

export function Profile(props: {
  active: () => boolean;
  locale: () => number;
  habits: HabitsTabSession;
  openArchive: () => void;
  openPractice: () => void;
  practicePreference?: Element;
}) {
  return (
    <ProfileScreen
      active={props.active}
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
          {props.practicePreference}
          <ProfileAction
            id="breeze-guide-again"
            label={() => t(props.locale(), "breeze_guide_again")}
            onActivate={() => {
              props.openPractice();
              selectTab("practice");
              return guideReplay();
            }}
          />
        </div>
      }
    />
  );
}

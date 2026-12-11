// The shared Entity account tab.

import { ProfileAction, ProfileScreen } from "waozi/entity/profile";
import { HabitsArchiveIcon, type HabitsTabSession } from "waozi/habits/embedded";
import { languageCode } from "./locale";

export function Profile(props: {
  active: () => boolean;
  locale: () => number;
  habits: HabitsTabSession;
  openArchive: () => void;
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
        <ProfileAction
          id="habits-archive"
          label={() => props.habits.archive.label(languageCode(props.locale()))}
          when={() => props.habits.archive.scope() !== undefined}
          icon={<HabitsArchiveIcon />}
          onActivate={props.openArchive}
        />
      }
    />
  );
}

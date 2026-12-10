// The shared Entity account tab.

import { AccountSection, ProfileAction } from "waozi/entity/profile";
import { HabitsArchiveIcon, type HabitsTabSession } from "waozi/habits/embedded";
import { languageCode } from "./locale";

export function Profile(props: {
  locale: () => number;
  habits: HabitsTabSession;
  openArchive: () => void;
}) {
  return (
    <section className="breeze-panel">
      <AccountSection
        locale={props.locale}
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
    </section>
  );
}

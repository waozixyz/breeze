import { parseJson } from "ziran";
import { dayOrdinal } from "ziran/time/calendar";
import { now } from "ziran/time/time";
import {
  createAchievements,
  type Achievement,
  type AchievementApp,
  type AwardMeasurements,
  type AwardRule,
  type AwardSource
} from "waozi/entity/profile";
import { habitAchievementReader, type HabitsTabSession } from "waozi/habits/embedded";
import {
  practiceAchievementApp,
  type PracticeTabSession
} from "waozi/practice/embedded";
import { t } from "../i18n/locale";
import catalog from "./achievement-rules.txt";

export const achievements = createAchievements((locale) =>
  t(locale, "apps_achievements_title")
);

interface Journal {
  achievementDays: () =>
    { revision: string; days: number[]; photos: number } | undefined;
}

function diaryReader(journal: Journal) {
  let cached: AwardMeasurements | undefined;
  return () => {
    const snapshot = journal.achievementDays();
    if (snapshot === undefined) {
      return undefined;
    }
    if (cached !== undefined && cached.revision === snapshot.revision) {
      return cached;
    }
    const weeks: Record<string, boolean> = {},
      months: Record<string, boolean> = {};
    let longest = 0,
      previous = 0;
    for (let i = 0; i < snapshot.days.length; i++) {
      const day = snapshot.days[i];
      const ordinal = dayOrdinal(day);
      weeks[String(Math.floor((ordinal + 3) / 7))] = true;
      months[String(Math.floor(day / 100))] = true;
      if (i > 0) {
        longest = Math.max(longest, ordinal - previous - 1);
      }
      previous = ordinal;
    }
    cached = {
      revision: snapshot.revision,
      counts: {
        "diary.days": snapshot.days.length,
        "diary.photo.days": snapshot.photos,
        "diary.weeks": Object.keys(weeks).length,
        "diary.months": Object.keys(months).length,
        "diary.return": longest
      }
    };
    return cached;
  };
}

function measuredApp(id: string, source: AwardSource): AchievementApp {
  let cached: { revision: string; achievements: Achievement[] } | undefined;
  let language = -1;
  return {
    id,
    source,
    label: (locale) => t(locale, "breeze_tab_" + id),
    read: (locale) => {
      const data = source.measure();
      if (data === undefined) {
        return undefined;
      }
      const revision = data.revision + "/" + achievements.ledger.revision();
      if (language === locale && cached?.revision === revision) {
        return cached;
      }
      language = locale;
      cached = {
        revision,
        achievements: source.rules.map((rule) => {
          const day = achievements.ledger.day(rule.id);
          const progress = Math.min(data.counts[rule.metric], rule.target);
          return {
            id: rule.id,
            title: t(locale, "badge." + rule.id + ".title"),
            description: t(locale, "badge." + rule.id + ".description"),
            target: rule.target,
            progress,
            awarded: day !== undefined || progress >= rule.target,
            earned_day: day ?? 0,
            icon_source: ""
          };
        })
      };
      return cached;
    }
  };
}

export function registerAchievements(
  practice: PracticeTabSession,
  habits: HabitsTabSession,
  session: { diary?: Journal; frame: (time: number) => boolean }
) {
  const result = parseJson(catalog);
  if (!result.ok) {
    throw Error("Invalid bundled achievement catalog");
  }
  const rules = result.value as { habits: AwardRule[]; diary: AwardRule[] };
  achievements.register(
    practiceAchievementApp((locale) => practice.achievements(locale, now() * 1000).data)
  );
  achievements.register(
    measuredApp("habits", {
      rules: rules.habits,
      measure: habitAchievementReader(habits)
    })
  );
  if (session.diary !== undefined) {
    achievements.register(
      measuredApp("diary", { rules: rules.diary, measure: diaryReader(session.diary) })
    );
  }
}

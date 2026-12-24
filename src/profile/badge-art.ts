import type { Resource } from "ziran";
import badge0 from "./badges/practices.sessions.1.webp";
import badge1 from "./badges/practices.sessions.5.webp";
import badge2 from "./badges/practices.sessions.10.webp";
import badge3 from "./badges/practices.sessions.25.webp";
import badge4 from "./badges/practices.sessions.50.webp";
import badge5 from "./badges/practices.sessions.100.webp";
import badge6 from "./badges/practices.sessions.250.webp";
import badge7 from "./badges/practices.days.7.webp";
import badge8 from "./badges/practices.days.30.webp";
import badge9 from "./badges/practices.days.100.webp";
import badge10 from "./badges/whm.sessions.1.webp";
import badge11 from "./badges/whm.sessions.5.webp";
import badge12 from "./badges/whm.sessions.10.webp";
import badge13 from "./badges/whm.sessions.25.webp";
import badge14 from "./badges/whm.sessions.50.webp";
import badge15 from "./badges/whm.sessions.100.webp";
import badge16 from "./badges/whm.days.3.webp";
import badge17 from "./badges/whm.days.7.webp";
import badge18 from "./badges/whm.days.30.webp";
import badge19 from "./badges/whm.days.100.webp";
import badge20 from "./badges/meditation.sessions.1.webp";
import badge21 from "./badges/meditation.sessions.5.webp";
import badge22 from "./badges/meditation.sessions.10.webp";
import badge23 from "./badges/meditation.sessions.25.webp";
import badge24 from "./badges/meditation.sessions.50.webp";
import badge25 from "./badges/meditation.days.3.webp";
import badge26 from "./badges/meditation.days.7.webp";
import badge27 from "./badges/meditation.days.30.webp";
import badge28 from "./badges/meditation.minutes.60.webp";
import badge29 from "./badges/meditation.minutes.600.webp";
import badge30 from "./badges/patterns.sessions.1.webp";
import badge31 from "./badges/patterns.sessions.5.webp";
import badge32 from "./badges/patterns.sessions.10.webp";
import badge33 from "./badges/patterns.sessions.25.webp";
import badge34 from "./badges/patterns.sessions.50.webp";
import badge35 from "./badges/patterns.sessions.100.webp";
import badge36 from "./badges/patterns.days.7.webp";
import badge37 from "./badges/patterns.days.30.webp";
import badge38 from "./badges/patterns.preset.box.webp";
import badge39 from "./badges/patterns.preset.coherent.webp";
import badge40 from "./badges/sunsalutation.sessions.1.webp";
import badge41 from "./badges/sunsalutation.sessions.5.webp";
import badge42 from "./badges/sunsalutation.sessions.10.webp";
import badge43 from "./badges/sunsalutation.sessions.25.webp";
import badge44 from "./badges/sunsalutation.sessions.50.webp";
import badge45 from "./badges/sunsalutation.sessions.100.webp";
import badge46 from "./badges/sunsalutation.days.3.webp";
import badge47 from "./badges/sunsalutation.days.7.webp";
import badge48 from "./badges/sunsalutation.days.30.webp";
import badge49 from "./badges/sunsalutation.days.100.webp";
import badge50 from "./badges/taichi.sessions.1.webp";
import badge51 from "./badges/taichi.sessions.5.webp";
import badge52 from "./badges/taichi.sessions.10.webp";
import badge53 from "./badges/taichi.sessions.25.webp";
import badge54 from "./badges/taichi.sessions.50.webp";
import badge55 from "./badges/taichi.sessions.100.webp";
import badge56 from "./badges/taichi.days.3.webp";
import badge57 from "./badges/taichi.days.7.webp";
import badge58 from "./badges/taichi.days.30.webp";
import badge59 from "./badges/taichi.days.100.webp";
import badge60 from "./badges/habits.created.1.webp";
import badge61 from "./badges/habits.days.1.webp";
import badge62 from "./badges/habits.days.3.webp";
import badge63 from "./badges/habits.days.7.webp";
import badge64 from "./badges/habits.days.14.webp";
import badge65 from "./badges/habits.days.30.webp";
import badge66 from "./badges/habits.days.60.webp";
import badge67 from "./badges/habits.days.100.webp";
import badge68 from "./badges/habits.days.180.webp";
import badge69 from "./badges/habits.days.365.webp";
import badge70 from "./badges/habits.completions.10.webp";
import badge71 from "./badges/habits.completions.50.webp";
import badge72 from "./badges/habits.completions.100.webp";
import badge73 from "./badges/habits.completions.500.webp";
import badge74 from "./badges/habits.single_scheduled_days.7.webp";
import badge75 from "./badges/habits.single_scheduled_days.30.webp";
import badge76 from "./badges/habits.single_scheduled_days.100.webp";
import badge77 from "./badges/habits.counter_target.1.webp";
import badge78 from "./badges/habits.question_answer.1.webp";
import badge79 from "./badges/habits.ended_span.1.webp";
import badge80 from "./badges/diary.days.1.webp";
import badge81 from "./badges/diary.days.3.webp";
import badge82 from "./badges/diary.days.7.webp";
import badge83 from "./badges/diary.days.14.webp";
import badge84 from "./badges/diary.days.30.webp";
import badge85 from "./badges/diary.days.60.webp";
import badge86 from "./badges/diary.days.100.webp";
import badge87 from "./badges/diary.days.180.webp";
import badge88 from "./badges/diary.days.365.webp";
import badge89 from "./badges/diary.weeks.2.webp";
import badge90 from "./badges/diary.weeks.4.webp";
import badge91 from "./badges/diary.weeks.12.webp";
import badge92 from "./badges/diary.weeks.26.webp";
import badge93 from "./badges/diary.months.3.webp";
import badge94 from "./badges/diary.months.6.webp";
import badge95 from "./badges/diary.months.12.webp";
import badge96 from "./badges/diary.photo_days.1.webp";
import badge97 from "./badges/diary.photo_days.5.webp";
import badge98 from "./badges/diary.photo_days.20.webp";
import badge99 from "./badges/diary.return.14.webp";

// Match by persistent award ID so changes to catalog order do not swap artwork.
export const badgeArt: Record<string, Resource> = {
  "practices.sessions.1": badge0,
  "practices.sessions.5": badge1,
  "practices.sessions.10": badge2,
  "practices.sessions.25": badge3,
  "practices.sessions.50": badge4,
  "practices.sessions.100": badge5,
  "practices.sessions.250": badge6,
  "practices.days.7": badge7,
  "practices.days.30": badge8,
  "practices.days.100": badge9,
  "whm.sessions.1": badge10,
  "whm.sessions.5": badge11,
  "whm.sessions.10": badge12,
  "whm.sessions.25": badge13,
  "whm.sessions.50": badge14,
  "whm.sessions.100": badge15,
  "whm.days.3": badge16,
  "whm.days.7": badge17,
  "whm.days.30": badge18,
  "whm.days.100": badge19,
  "meditation.sessions.1": badge20,
  "meditation.sessions.5": badge21,
  "meditation.sessions.10": badge22,
  "meditation.sessions.25": badge23,
  "meditation.sessions.50": badge24,
  "meditation.days.3": badge25,
  "meditation.days.7": badge26,
  "meditation.days.30": badge27,
  "meditation.minutes.60": badge28,
  "meditation.minutes.600": badge29,
  "patterns.sessions.1": badge30,
  "patterns.sessions.5": badge31,
  "patterns.sessions.10": badge32,
  "patterns.sessions.25": badge33,
  "patterns.sessions.50": badge34,
  "patterns.sessions.100": badge35,
  "patterns.days.7": badge36,
  "patterns.days.30": badge37,
  "patterns.preset.box": badge38,
  "patterns.preset.coherent": badge39,
  "sunsalutation.sessions.1": badge40,
  "sunsalutation.sessions.5": badge41,
  "sunsalutation.sessions.10": badge42,
  "sunsalutation.sessions.25": badge43,
  "sunsalutation.sessions.50": badge44,
  "sunsalutation.sessions.100": badge45,
  "sunsalutation.days.3": badge46,
  "sunsalutation.days.7": badge47,
  "sunsalutation.days.30": badge48,
  "sunsalutation.days.100": badge49,
  "taichi.sessions.1": badge50,
  "taichi.sessions.5": badge51,
  "taichi.sessions.10": badge52,
  "taichi.sessions.25": badge53,
  "taichi.sessions.50": badge54,
  "taichi.sessions.100": badge55,
  "taichi.days.3": badge56,
  "taichi.days.7": badge57,
  "taichi.days.30": badge58,
  "taichi.days.100": badge59,
  "habits.created.1": badge60,
  "habits.days.1": badge61,
  "habits.days.3": badge62,
  "habits.days.7": badge63,
  "habits.days.14": badge64,
  "habits.days.30": badge65,
  "habits.days.60": badge66,
  "habits.days.100": badge67,
  "habits.days.180": badge68,
  "habits.days.365": badge69,
  "habits.completions.10": badge70,
  "habits.completions.50": badge71,
  "habits.completions.100": badge72,
  "habits.completions.500": badge73,
  "habits.single_scheduled_days.7": badge74,
  "habits.single_scheduled_days.30": badge75,
  "habits.single_scheduled_days.100": badge76,
  "habits.counter_target.1": badge77,
  "habits.question_answer.1": badge78,
  "habits.ended_span.1": badge79,
  "diary.days.1": badge80,
  "diary.days.3": badge81,
  "diary.days.7": badge82,
  "diary.days.14": badge83,
  "diary.days.30": badge84,
  "diary.days.60": badge85,
  "diary.days.100": badge86,
  "diary.days.180": badge87,
  "diary.days.365": badge88,
  "diary.weeks.2": badge89,
  "diary.weeks.4": badge90,
  "diary.weeks.12": badge91,
  "diary.weeks.26": badge92,
  "diary.months.3": badge93,
  "diary.months.6": badge94,
  "diary.months.12": badge95,
  "diary.photo_days.1": badge96,
  "diary.photo_days.5": badge97,
  "diary.photo_days.20": badge98,
  "diary.return.14": badge99
};

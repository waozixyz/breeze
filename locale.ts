import { createI18n } from "ziran/i18n/i18n";
import { languageCodes } from "ziran/i18n/languages";

// One catalog per language code, following the Entity language list. The
// English catalog covers the codes without a translation yet.
import catalogEn from "./i18n/en.txt";
import catalogDe from "./i18n/de.txt";
import catalogEs from "./i18n/es.txt";
import catalogCs from "./i18n/cs.txt";
import catalogFr from "./i18n/fr.txt";
import catalogPt from "./i18n/pt.txt";
import catalogRu from "./i18n/ru.txt";
import catalogJa from "./i18n/ja.txt";
import catalogKo from "./i18n/ko.txt";
import catalogZh from "./i18n/zh.txt";

const translated: Record<string, string> = {
  en: catalogEn,
  de: catalogDe,
  es: catalogEs,
  cs: catalogCs,
  fr: catalogFr,
  pt: catalogPt,
  ru: catalogRu,
  ja: catalogJa,
  ko: catalogKo,
  zh: catalogZh
};

export const t = createI18n(languageCodes.map((code) => translated[code] ?? catalogEn));

/** The Entity language code for one language index; unknown indexes use the
    first code, exactly like the Entity language list itself. */
export function languageCode(index: number): string {
  const code = languageCodes[index];
  return code === undefined ? languageCodes[0] : code;
}

import { createI18n } from "ziran/i18n/i18n";
import { languageCodes } from "ziran/i18n/languages";

// One catalog per language code, following the Entity language list. The
// English catalog covers the codes without a translation yet.
import catalogEn from "./en.txt";
import catalogDe from "./de.txt";
import catalogEs from "./es.txt";
import catalogCs from "./cs.txt";
import catalogFr from "./fr.txt";
import catalogPt from "./pt.txt";
import catalogRu from "./ru.txt";
import catalogJa from "./ja.txt";
import catalogKo from "./ko.txt";
import catalogZh from "./zh.txt";
import catalogId from "./id.txt";
import catalogIt from "./it.txt";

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
  zh: catalogZh,
  id: catalogId,
  it: catalogIt
};

export const t = createI18n(languageCodes.map((code) => translated[code] ?? catalogEn));

/** The Entity language code for one language index; unknown indexes use the
    first code, exactly like the Entity language list itself. */
export function languageCode(index: number): string {
  const code = languageCodes[index];
  return code === undefined ? languageCodes[0] : code;
}

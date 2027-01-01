import type { Catalog } from "ziran/i18n/resources";
import { createResourceI18n } from "ziran/i18n/resources";
import { languageCodes } from "ziran/i18n/languages";

// One catalog per language code, following the Entity language list. The
// English catalog covers the codes without a translation yet.
import catalogEn from "./en.txt?resource";
import catalogDe from "./de.txt?resource";
import catalogEs from "./es.txt?resource";
import catalogCs from "./cs.txt?resource";
import catalogFr from "./fr.txt?resource";
import catalogPt from "./pt.txt?resource";
import catalogRu from "./ru.txt?resource";
import catalogJa from "./ja.txt?resource";
import catalogKo from "./ko.txt?resource";
import catalogZh from "./zh.txt?resource";
import catalogId from "./id.txt?resource";
import catalogIt from "./it.txt?resource";

const translated: Record<string, Catalog> = {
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

export const t = createResourceI18n(languageCodes.map((code) => translated[code] ?? catalogEn));

/** The Entity language code for one language index; unknown indexes use the
    first code, exactly like the Entity language list itself. */
export function languageCode(index: number): string {
  const code = languageCodes[index];
  return code === undefined ? languageCodes[0] : code;
}

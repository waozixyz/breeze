import { print } from "ziran";
import catalogEn from "../src/i18n/en.txt";
import catalogDe from "../src/i18n/de.txt";
import catalogEs from "../src/i18n/es.txt";
import catalogCs from "../src/i18n/cs.txt";
import catalogFr from "../src/i18n/fr.txt";
import catalogPt from "../src/i18n/pt.txt";
import catalogRu from "../src/i18n/ru.txt";
import catalogJa from "../src/i18n/ja.txt";
import catalogKo from "../src/i18n/ko.txt";
import catalogZh from "../src/i18n/zh.txt";
import catalogId from "../src/i18n/id.txt";
import catalogIt from "../src/i18n/it.txt";

function check(condition: boolean, message: string): void {
  if (!condition) {
    throw message;
  }
}

const keys = [
  "settings_tab_about",
  "update_available_row",
  "update_available_toast",
  "report_bug",
  "report_send", "report_share", "report_sent", "report_failed",
  "report_connect", "report_size", "lumi_data",
  "telegram_lumi", "telegram_help", "telegram_tasks", "telegram_open",
  "update_download"
];

function value(catalog: string, key: string): string | undefined {
  const line = catalog.split("\n").find((row) => row.startsWith(key + "|"));
  return line === undefined ? undefined : line.slice(key.length + 1);
}

function count(catalog: string, key: string): number {
  return catalog.split("\n").filter((row) => row.startsWith(key + "|")).length;
}

// The English wording is the contract the other languages translate.
check(value(catalogEn, "settings_tab_about") === "About", "About key in English");
check(
  value(catalogEn, "update_available_row") === "Update available",
  "Row key in English"
);
check(
  value(catalogEn, "update_available_toast") ===
    "A new version is available. See Settings -> About.",
  "Toast key in English"
);
check(value(catalogEn, "update_download") === "Download", "Download key in English");

// Every language carries each update key exactly once with readable text.
const catalogs: Array<[string, string]> = [
  ["en", catalogEn],
  ["de", catalogDe],
  ["es", catalogEs],
  ["cs", catalogCs],
  ["fr", catalogFr],
  ["pt", catalogPt],
  ["ru", catalogRu],
  ["ja", catalogJa],
  ["ko", catalogKo],
  ["zh", catalogZh],
  ["id", catalogId],
  ["it", catalogIt]
];
for (const [code, catalog] of catalogs) {
  const help = value(catalog, "telegram_help") ?? "";
  const tasks = value(catalog, "telegram_tasks") ?? "";
  check(help.includes("/help") && help.includes("@inlumi_bot"), "Bot instructions in " + code);
  check(tasks.includes("/lists") && tasks.includes("/todo"), "Task examples in " + code);
  check(count(catalog, "report_hint") === 0, "No inline support prompt in " + code);
  for (const key of keys) {
    check(count(catalog, key) === 1, "Single " + key + " in " + code);
    const text = value(catalog, key);
    check(text !== undefined && text.length > 0, "Nonempty " + key + " in " + code);
  }
}

print("PASS update words: update and support keys exist once in every language");

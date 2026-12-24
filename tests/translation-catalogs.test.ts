import { print } from "ziran";
import { languageCodes } from "ziran/i18n/languages";
import { t } from "../src/i18n/locale";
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

function entries(catalog: string): Map<string, string> {
  const lines = catalog.split("\n");
  if (lines.pop() !== "") {
    throw "A catalog must end with a newline";
  }
  const rows = new Map<string, string>();
  for (const line of lines) {
    const separator = line.indexOf("|");
    if (separator <= 0) {
      throw "Line without key or value: " + line;
    }
    const key = line.slice(0, separator);
    const value = line.slice(separator + 1);
    if (rows.has(key)) {
      throw "Duplicate key " + key;
    }
    if (value === "" || value !== value.trim() || value.includes("\r")) {
      throw "Empty or padded value for " + key;
    }
    rows.set(key, value);
  }
  return rows;
}

function placeholders(text: string): string[] {
  return text.match(/%[sd]/g) ?? [];
}

const english = entries(catalogEn);
const catalogs: Array<[string, string]> = [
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

// Every language translates the whole English shell: the same keys, once each,
// with the same placeholders in the same order.
for (const [code, catalog] of catalogs) {
  const rows = entries(catalog);
  check(rows.size === english.size, "Key count matches English in " + code);
  for (const [key, value] of english) {
    const translated = rows.get(key);
    check(
      translated !== undefined,
      "Missing key " + key + " in " + code
    );
    check(
      JSON.stringify(placeholders(translated!)) ===
        JSON.stringify(placeholders(value)),
      "Placeholders of " + key + " differ in " + code
    );
  }
  for (const key of rows.keys()) {
    check(english.has(key), "Extra key " + key + " in " + code);
  }
}

// The clear-data wording is a contract: it lists exactly what the eraser
// deletes. erase.c and web.ts keep the account key, other apps and what older
// versions stored, so the dialog never claims to delete more than this.
const expected: Array<[string, string]> = [
  ["manage_data", "Manage data"],
  ["data_clear", "Clear local data"],
  ["data_clear_title", "Clear local data?"],
  ["data_clear_what", "This is deleted from this device:"],
  ["data_clear_practice", "Practice sessions and settings"],
  ["data_clear_habits", "Habits and Lumi chats"],
  ["data_clear_diary", "Diary entries and photos"],
  ["data_clear_lists", "Lists"],
  ["data_clear_files", "Your own music, sounds and downloads"],
  [
    "data_clear_account",
    "You are signed out. Your key stays on this device, and nothing changes on the server. What is not synced yet is lost."
  ],
  ["data_clear_guest", "Without an account there is no other copy."],
  [
    "data_clear_shared",
    "The separate Habits, Practice, Diary and Lumi apps on this computer use the same data."
  ],
  [
    "data_clear_legacy",
    "What an older version saved in the browser stays on this device."
  ],
  ["data_clear_button", "Clear"],
  ["data_cleared", "Data cleared"],
  ["data_cleared_partly", "Some files could not be deleted"],
  ["data_clear_failed", "The data could not be cleared"],
  ["data_clear_locked", "Enter your PIN first"]
];
for (const [key, value] of expected) {
  check(english.get(key) === value, "English wording of " + key);
}

// locale.ts must serve each catalog at its own language index, including the
// new Indonesian and Italian ones.
const all: Array<[string, string]> = [["en", catalogEn], ...catalogs];
for (const [code, catalog] of all) {
  const index = languageCodes.indexOf(code);
  check(index >= 0, code + " is in the Entity language list");
  const wanted = entries(catalog).get("manage_data");
  check(
    t(index, "manage_data") === wanted,
    "locale.ts serves the " + code + " catalog"
  );
}
const abIndex = languageCodes.indexOf("ab");
check(
  abIndex >= 0 && t(abIndex, "manage_data") === "Manage data",
  "Languages without a catalog keep the English fallback"
);
const idIndex = languageCodes.indexOf("id");
const itIndex = languageCodes.indexOf("it");
check(
  t(idIndex, "manage_data") === "Kelola data" &&
    t(itIndex, "manage_data") === "Gestisci i dati" &&
    t(idIndex, "manage_data") !== t(0, "manage_data"),
  "Indonesian and Italian are translated, not English"
);

print(
  "PASS translation catalogs: " +
    (catalogs.length + 1) +
    " languages share the English keys and placeholders"
);

import { countUsage } from "../profile/usage-events";
import { parseJson, readData, signal, writeData } from "ziran";
import { isObject } from "ziran/json/json";
import { accountOwner, accountStatus } from "waozi/entity/profile";
import { legacyLocalUser, legacyMigration, legacySetting } from "../migration/legacy";
import { selectTab, type Tab } from "../shell/state";
import { loadRadio } from "../radio/player";
import { design, importLegacyTheme, restoreDesign, type Design } from "../profile/theme";
import { importLegacyDisplay } from "../profile/display-rules";
import { t } from "../i18n/locale";
import { guestsDebugEnabled } from "../guests/debug";

const titles: Record<string, string> = {
  lumi: "achievement_group_lumi",
  habits: "tab_habits",
  practice: "tab_practice",
  lists: "tab_elist",
  diary: "tab_diary",
  more: "more",
  radio: "app_name_radio",
  apps: "launcher_title",
  guests: "guests",
  breaks: "breaks_title",
  account: "tab_profile"
};
export const installed = ["lumi", "habits", "practice", "lists", "diary"];
if (guestsDebugEnabled()) {
  installed.push("guests");
}
installed.push("more");
const defaults = ["lumi", "habits", "practice"];
const routes: Record<string, string> = {
  "1": "habits",
  "2": "practice",
  "3": "lists",
  "11": "diary",
  "12": "lumi"
};
export const page = signal("account");
export const pins = signal(defaults);
export const grid = signal(false);
export const search = signal("");
export const editing = signal(false);
export const owner = signal("");

export function word(locale: number, key: string) {
  return t(locale, "apps_" + key);
}

export function title(locale: number, id: string) {
  if (id === "breaks") return t(locale, "breaks_title");
  return word(locale, titles[id]);
}

function clean(ids: unknown[]): string[] {
  const result: string[] = [];
  for (const id of ids) {
    if (typeof id === "string" && installed.includes(id) && !result.includes(id)) {
      result.push(id);
    }
  }
  return result;
}

function importedPins(): string[] {
  for (const key of ["launcher_favorite_", "bottom_nav_route_"]) {
    const count = legacySetting(key + "count");
    if (count === undefined) {
      continue;
    }
    const found: string[] = [];
    for (let index = 0; index < Math.min(Number(count), 13); index++) {
      const id = routes[legacySetting(key + String(index)) ?? ""];
      if (id) {
        found.push(id);
      }
    }
    return clean(found);
  }
  return defaults;
}

export function accountKey(): string {
  if (accountStatus.value !== "ok" || legacyMigration.value === "loading") {
    return "";
  }
  return accountOwner.value
    ? "owner-" + accountOwner.value
    : "local-" + (legacyLocalUser() || "guest");
}

export function loadLauncher(): boolean {
  const key = accountKey();
  if (owner.value === key) {
    return false;
  }
  owner.value = key;
  const available = loadRadio(key);
  if (available && !installed.includes("radio")) {
    installed.splice(installed.indexOf("more"), 0, "radio");
  }
  if (!available && installed.includes("radio")) {
    installed.splice(installed.indexOf("radio"), 1);
  }
  editing.value = false;
  search.value = "";
  if (page.value !== "account") {
    page.value = "apps";
  }
  pins.value = defaults;
  grid.value = false;
  restoreDesign(undefined);
  if (key) {
    const saved = readData("breeze", "launcher-" + key, "");
    const value = saved ? parseJson(saved).value : undefined;
    if (
      isObject(value) &&
      Array.isArray(value.pins) &&
      typeof value.grid === "boolean"
    ) {
      pins.value = clean(value.pins);
      grid.value = value.grid;
      restoreDesign(value.design);
    } else {
      importLegacyTheme(legacySetting("theme"), legacySetting("theme_source"));
      importLegacyDisplay(
        design,
        legacySetting("orientation_mode"),
        legacySetting("fullscreen")
      );
      pins.value = importedPins();
      grid.value = legacySetting("launcher_grid_view") === "1";
    }
  }
  return true;
}

export function updateLayout(
  order: string[],
  tiles: boolean,
  appearance = design.value
) {
  if (!owner.value || owner.value !== accountKey()) {
    return;
  }
  const before = design.value;
  if (before.color !== appearance.color || before.theme !== appearance.theme) countUsage("theme");
  if (before.radius !== appearance.radius) countUsage("radius");
  if (before.density !== appearance.density) countUsage("density");
  if (before.orientation !== appearance.orientation) countUsage("orientation");
  if (before.fullscreen !== appearance.fullscreen) countUsage("fullscreen");
  if (tiles !== grid.value || order.join(",") !== pins.value.join(",")) countUsage("layout");
  pins.value = clean(order);
  grid.value = tiles;
  design.value = appearance;
  writeData(
    "breeze",
    "launcher-" + owner.value,
    JSON.stringify({
      pins: pins.value,
      grid: tiles,
      design: appearance
    })
  );
}

export function updateDesign(appearance: Design) {
  updateLayout(pins.value, grid.value, appearance);
}

export function movePin(id: string, delta: number) {
  const from = pins.value.indexOf(id);
  const to = from + delta;
  if (from < 0 || to < 0 || to >= pins.value.length || !delta) {
    return;
  }
  const reordered = pins.value.filter((item) => item !== id);
  reordered.splice(to, 0, id);
  updateLayout(reordered, grid.value);
}

export function nativeTab(id: string): Tab | undefined {
  if (id === "practice") return "practice";
  if (id === "diary") return "diary";
  if (id === "habits") return "habits";
  return undefined;
}

export function openPage(
  id: string,
  navigate: (destination: Tab) => boolean = selectTab
) {
  if (
    id !== "apps" &&
    id !== "account" &&
    id !== "breaks" &&
    !installed.includes(id)
  ) {
    return;
  }
  editing.value = false;
  const destination = nativeTab(id);
  if (destination !== undefined) {
    page.value = "account";
    navigate(destination);
  } else {
    page.value = id;
    navigate("profile");
  }
}

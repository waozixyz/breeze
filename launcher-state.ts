import { parseJson, readData, signal, writeData } from "ziran";
import { isObject } from "ziran/json/json";
import { accountOwner, accountStatus } from "waozi/entity/profile";
import { legacyLocalUser, legacyMigration, legacySetting } from "./legacy";
import { selectTab, type Tab } from "./state";
import { loadRadio } from "./radio/player";
import { design, restoreDesign, type Design } from "./theme";
import { t } from "./locale";

const titles: Record<string, string> = {
  lumi: "achievement_group_lumi",
  habits: "tab_habits",
  practice: "tab_practice",
  lists: "tab_elist",
  diary: "tab_diary",
  library: "app_name_library",
  radio: "app_name_radio",
  apps: "launcher_title",
  account: "tab_profile",
  settings: "settings_title"
};
export const installed = ["lumi", "habits", "practice", "lists", "diary", "library"];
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
export const navigationTop = signal(false);
export const owner = signal("");

export function word(locale: number, key: string) {
  return t(locale, "apps_" + key);
}

export function title(locale: number, id: string) {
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
    installed.push("radio");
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
  navigationTop.value = false;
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
      navigationTop.value = value.navigationTop === true;
      restoreDesign(value.design);
    } else {
      pins.value = importedPins();
      grid.value = legacySetting("launcher_grid_view") === "1";
    }
  }
  return true;
}

export function updateLayout(
  order: string[],
  tiles: boolean,
  top = navigationTop.value,
  appearance = design.value
) {
  if (!owner.value || owner.value !== accountKey()) {
    return;
  }
  pins.value = clean(order);
  grid.value = tiles;
  navigationTop.value = top;
  design.value = appearance;
  writeData(
    "breeze",
    "launcher-" + owner.value,
    JSON.stringify({
      pins: pins.value,
      grid: tiles,
      navigationTop: top,
      design: appearance
    })
  );
}

export function updateDesign(appearance: Design) {
  updateLayout(pins.value, grid.value, navigationTop.value, appearance);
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

export function openPage(
  id: string,
  navigate: (destination: Tab) => boolean = selectTab
) {
  editing.value = false;
  if (id === "practice" || id === "diary" || id === "habits") {
    page.value = "account";
    navigate(id as Tab);
  } else {
    page.value = id;
    navigate("profile");
  }
}

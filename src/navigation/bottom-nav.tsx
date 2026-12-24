import { viewport, type Element } from "ziran";
import { BottomNavigation, BottomNavigationAction } from "ziran/mui/material";
import { t } from "../i18n/locale";
import { loadLauncher, page, pins, title, openPage } from "./launcher-state";
import type { Tab } from "../shell/state";

const paths: Record<string, string> = {
  practice:
    "M12 21C7 14 7 8 12 3C17 8 17 14 12 21ZM11 21C5 20 2 15 3 8C9 9 12 14 11 21ZM13 21C19 20 22 15 21 8C15 9 12 14 13 21ZM6 21H18",
  diary:
    "M12 6C9 4 6 4 3 5V20C6 19 9 19 12 21C15 19 18 19 21 20V5C18 4 15 4 12 6ZM12 6V21",
  habits: "M5 19C2 10 10 5 20 4C19 14 12 21 5 19ZM5 19L16 8",
  apps: "M3 3H10V10H3ZM14 3H21V10H14ZM3 14H10V21H3ZM14 14H21V21H14",
  more: "M3 3H10V10H3ZM14 3H21V10H14ZM3 14H10V21H3ZM14 17.5H21M17.5 14V21",
  lists: "M3 5L5 7L8 3M11 5H21M3 12L5 14L8 10M11 12H21M3 19L5 21L8 17M11 19H21",
  radio:
    "M3 8L19 2M3 8H21V21H3ZM15 14.5A3 3 0 1 1 21 14.5A3 3 0 1 1 15 14.5ZM6 12H11M6 16H11",
  lumi: "M12 5Q14 11 20 12Q14 13 12 21Q10 13 4 12Q10 11 12 5ZM5 2V7M2.5 4.5H7.5M19 16V22M16 19H22",
  account: "M16 7A4 4 0 1 1 8 7A4 4 0 1 1 16 7ZM4 21V19C4 12 20 12 20 19V21",
  settings:
    "M3 6H9M13 6H21M3 12H14M18 12H21M3 18H6M10 18H21M13 6A2 2 0 1 1 9 6A2 2 0 1 1 13 6ZM18 12A2 2 0 1 1 14 12A2 2 0 1 1 18 12ZM10 18A2 2 0 1 1 6 18A2 2 0 1 1 10 18Z"
};

// The SVG contains no account data or handlers. The renderer resolves
// currentColor against the parent on every visit, including theme changes.
const icons: Record<string, Element> = {};

export function appIcon(id: string, size: number) {
  const key = id + "-" + size;
  const cached = icons[key];
  if (cached !== undefined) {
    return cached;
  }
  const path = paths[id] ?? "";
  const icon = (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      aria-hidden={true}
      fill="none"
      stroke="currentColor"
      stroke-width="1.7"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <path d={path} />
    </svg>
  );
  icons[key] = icon;
  return icon;
}

// Only the labels and available width affect the actions for a given pin list.
// The Material group still binds selection and callbacks on each render.
let navigation:
  { order: string[]; locale: number; compact: boolean; actions: Element[] } | undefined;

function navigationActions(locale: number) {
  const order = pins.value;
  const compact = viewport().width < (order.length + 1) * 66;
  if (
    navigation &&
    navigation.order === order &&
    navigation.locale === locale &&
    navigation.compact === compact
  ) {
    return navigation.actions;
  }
  const tabs = [...order, "apps"];
  const actions = tabs.map((id) => {
    const label = title(locale, id);
    return (
      <BottomNavigationAction
        key={id}
        value={id}
        className="mui-text breeze-nav-item"
        id={"breeze-tab-" + (id === "apps" ? "profile" : id)}
        aria-label={label}
        title={label}
        icon={<span className="breeze-nav-indicator">{appIcon(id, 24)}</span>}
        label={compact ? undefined : <span className="breeze-nav-label">{label}</span>}
      />
    );
  });
  navigation = { order, locale, compact, actions };
  return actions;
}

export function BottomNav(props: {
  active: Tab;
  locale: number;
  onSelect: (tab: Tab) => boolean;
}) {
  const selected = props.active === "profile" ? page.value : props.active;
  const current = pins.value.includes(selected) ? selected : "apps";
  return (
    <nav
      className={
        props.active === "practice"
          ? "breeze-bottom-nav breeze-practice-nav"
          : "breeze-bottom-nav"
      }
      id="breeze-bottom-nav"
      aria-label={t(props.locale, "breeze_nav_label")}
      onFrame={(time) => loadLauncher() || { nextFrame: time + 1000 }}
    >
      <BottomNavigation
        value={current}
        className="breeze-navigation"
        onChange={(_, id: string) => openPage(id, props.onSelect)}
      >
        {navigationActions(props.locale)}
      </BottomNavigation>
    </nav>
  );
}

import { viewport, type Element } from "ziran";
import { BottomNavigation, BottomNavigationAction } from "ziran/mui/material";
import { t } from "../i18n/locale";
import { loadLauncher, page, pins, title, openPage } from "./launcher-state";
import type { Tab } from "../shell/state";
import { AppIcon } from "./app-icon";

// The SVG contains no account data or handlers. The renderer resolves
// currentColor against the parent on every visit, including theme changes.
const icons: Record<string, Element> = {};

export function appIcon(id: string, size: number) {
  const key = id + "-" + size;
  const cached = icons[key];
  if (cached !== undefined) {
    return cached;
  }
  const icon = <AppIcon id={id} size={size} color="currentColor" />;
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

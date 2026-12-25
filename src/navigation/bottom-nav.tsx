import { viewport, type Element } from "ziran";
import { TabBar } from "./tab-bar";
import { design } from "../profile/theme";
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

const colors = {
  surface: "var(--mui-surface-container)",
  text: "var(--mui-text)",
  secondary: "var(--mui-text-secondary)",
  indicator: "var(--mui-primary-container)",
  onIndicator: "currentColor",
  inactiveIcon: "currentColor"
};

// Reuse unchanged navigation while scrolling or animating the active panel.
let navigation: {
  order: string[];
  locale: number;
  compact: boolean;
  selected: string;
  density: string;
  select: (tab: Tab) => boolean;
  bar: Element;
} | undefined;

function navigationBar(locale: number, selected: string, select: (tab: Tab) => boolean) {
  const order = pins.value;
  const compact = viewport().width < (order.length + 1) * 66;
  const density = design.value.density;
  if (navigation && navigation.order === order && navigation.locale === locale &&
      navigation.compact === compact && navigation.selected === selected &&
      navigation.density === density && navigation.select === select) {
    return navigation.bar;
  }
  const items = [...order, "apps"].map((id) => ({ id, label: title(locale, id) }));
  const bar = (
    <TabBar items={items} compact={compact} density={density} selected={selected}
      colors={colors} onSelect={(id) => openPage(id, select)} />
  );
  navigation = { order, locale, compact, selected, density, select, bar };
  return bar;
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
      {navigationBar(props.locale, current, props.onSelect)}
    </nav>
  );
}

import { viewport } from "ziran";
import { t } from "./locale";
import { loadLauncher, page, pins, title, openPage } from "./launcher-state";
import type { Tab } from "./state";

const destinations = [
  {
    tab: "practice",
    icon: "M12 21C7 14 7 8 12 3C17 8 17 14 12 21ZM11 21C5 20 2 15 3 8C9 9 12 14 11 21ZM13 21C19 20 22 15 21 8C15 9 12 14 13 21ZM6 21H18"
  },
  {
    tab: "diary",
    icon: "M12 6C9 4 6 4 3 5V20C6 19 9 19 12 21C15 19 18 19 21 20V5C18 4 15 4 12 6ZM12 6V21"
  },
  { tab: "habits", icon: "M5 19C2 10 10 5 20 4C19 14 12 21 5 19ZM5 19L16 8" },
  {
    tab: "apps",
    icon: "M3 3H10V10H3ZM14 3H21V10H14ZM3 14H10V21H3ZM14 14H21V21H14"
  },
  {
    tab: "lists",
    icon: "M3 5L5 7L8 3M11 5H21M3 12L5 14L8 10M11 12H21M3 19L5 21L8 17M11 19H21"
  },
  {
    tab: "radio",
    icon: "M3 8L19 2M3 8H21V21H3ZM15 14.5A3 3 0 1 1 21 14.5A3 3 0 1 1 15 14.5ZM6 12H11M6 16H11"
  },
  { tab: "library", icon: "M3 4H7V20H3ZM9 4H13V20H9ZM15 5L19 4L22 19L18 20Z" },
  {
    tab: "lumi",
    icon: "M12 5Q14 11 20 12Q14 13 12 21Q10 13 4 12Q10 11 12 5ZM5 2V7M2.5 4.5H7.5M19 16V22M16 19H22"
  },
  {
    tab: "account",
    icon: "M16 7A4 4 0 1 1 8 7A4 4 0 1 1 16 7ZM4 21V19C4 12 20 12 20 19V21"
  },
  {
    tab: "settings",
    icon: "M3 6H9M13 6H21M3 12H14M18 12H21M3 18H6M10 18H21M13 6A2 2 0 1 1 9 6A2 2 0 1 1 13 6ZM18 12A2 2 0 1 1 14 12A2 2 0 1 1 18 12ZM10 18A2 2 0 1 1 6 18A2 2 0 1 1 10 18Z"
  }
];

export function appIcon(id: string, size: number) {
  const entry = destinations.find((item) => item.tab === id);
  return (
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
      <path d={entry?.icon ?? ""} />
    </svg>
  );
}

export function BottomNav(props: {
  active: Tab;
  locale: number;
  onSelect: (tab: Tab) => boolean;
}) {
  const selected = props.active === "profile" ? page.value : props.active;
  const current = pins.value.includes(selected) ? selected : "apps";
  const tabs = [...pins.value, "apps"];
  const compact = viewport().width < tabs.length * 66;
  return (
    <nav
      className="breeze-bottom-nav"
      id="breeze-bottom-nav"
      aria-label={t(props.locale, "breeze_nav_label")}
      onFrame={loadLauncher}
    >
      {tabs.map((id) => {
        const label = title(props.locale, id);
        return (
          <button
            key={id}
            type="button"
            className="breeze-nav-item"
            id={"breeze-tab-" + (id === "apps" ? "profile" : id)}
            aria-current={current === id ? "page" : undefined}
            aria-label={label}
            title={label}
            onClick={() => openPage(id, props.onSelect)}
          >
            <span className="breeze-nav-indicator">{appIcon(id, 24)}</span>
            {compact ? undefined : <span className="breeze-nav-label">{label}</span>}
          </button>
        );
      })}
    </nav>
  );
}

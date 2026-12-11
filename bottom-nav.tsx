import { t } from "./locale";
import type { Tab } from "./state";

const destinations: { tab: Tab; icon: string }[] = [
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
    tab: "profile",
    icon: "M12 12C15 12 17 10 17 7C17 4 15 2 12 2C9 2 7 4 7 7C7 10 9 12 12 12ZM3 22V20C3 15 7 14 12 14C17 14 21 15 21 20V22"
  }
];

export function BottomNav(props: {
  active: Tab;
  locale: number;
  onSelect: (tab: Tab) => boolean;
}) {
  return (
    <nav
      className="breeze-bottom-nav"
      id="breeze-bottom-nav"
      aria-label={t(props.locale, "breeze_nav_label")}
    >
      {destinations.map(({ tab, icon }) => (
        <button
          key={tab}
          type="button"
          className="breeze-nav-item"
          id={"breeze-tab-" + tab}
          aria-current={props.active === tab ? "page" : undefined}
          onClick={() => props.onSelect(tab)}
        >
          <svg
            viewBox="0 0 24 24"
            width={24}
            height={24}
            aria-hidden={true}
            fill="none"
            stroke="currentColor"
            stroke-width="1.6"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d={icon} />
          </svg>
          <span>{t(props.locale, "breeze_tab_" + tab)}</span>
        </button>
      ))}
    </nav>
  );
}

import { IconButton } from "ziran/mui/material";
import { openPage, page, pins, title, word } from "./launcher-state";
import type { Tab } from "../shell/state";

export function AppBar(props: { active: Tab; locale: number }) {
  const app = props.active === "profile" ? page.value : props.active;
  // Lumi already exposes the same return action in its own toolbar.
  if (app === "account" || app === "apps" || app === "lumi" || pins.value.includes(app)) {
    return null;
  }
  const back = word(props.locale, "back_button");
  return (
    <header className="breeze-title-bar breeze-app-bar">
      <IconButton
        id="breeze-app-back"
        aria-label={back}
        title={back}
        onClick={() => openPage("apps")}
      >
        <svg viewBox="0 0 24 24" width={24} height={24} aria-hidden={true}>
          <path
            d="M20 12H4M11 5L4 12L11 19"
            fill="none"
            stroke="currentColor"
            stroke-width={2}
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
      </IconButton>
      <h1>{title(props.locale, app)}</h1>
    </header>
  );
}

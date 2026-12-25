import { PageHeader } from "./page-header";
import { openPage, page, pins, title, word } from "./launcher-state";
import type { Tab } from "../shell/state";

export function AppBar(props: { active: Tab; locale: number }) {
  const app = props.active === "profile" ? page.value : props.active;
  // Lumi already exposes the same return action in its own toolbar.
  if (
    app === "account" ||
    app === "apps" ||
    app === "lumi" ||
    pins.value.includes(app)
  ) {
    return null;
  }
  const back = word(props.locale, "back_button");
  return (
    <header className="breeze-title-bar breeze-app-bar">
      <PageHeader
        title={title(props.locale, app)}
        color="currentColor"
        divider="var(--mui-divider)"
        back={{ label: back, onPress: () => openPage("apps") }}
      />
    </header>
  );
}

import { signal } from "ziran";
import { t } from "./locale";
import { appSections } from "../apps/catalog";
import { appIcon } from "./bottom-nav";
import { installed, openPage, title, word } from "./launcher-state";

const command = signal("");

export function Lumi(props: { locale: number; guide: () => void }) {
  const locale = props.locale;
  const results = appSections(
    [...installed.filter((id) => id !== "lumi"), "account", "settings"].map((id) => ({
      id,
      name: title(locale, id)
    })),
    undefined,
    command.value
  );
  const matches = results.length ? results[0].items : [];
  function launch(id: string) {
    command.value = "";
    openPage(id);
  }
  return (
    <section className="breeze-column">
      <div className="hub-panel">
        {appIcon("lumi", 36)}
        <h2>{t(locale, "breeze_guide_title")}</h2>
        <p>{t(locale, "breeze_guide_tabs")}</p>
        <button className="hub-button hub-primary" onClick={props.guide}>
          {t(locale, "breeze_guide_again")}
        </button>
      </div>
      <input
        className="hub-input"
        aria-label={word(locale, "command")}
        placeholder={word(locale, "command")}
        value={command.value}
        onInput={(value) => {
          command.value = value;
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter" && matches.length) {
            launch(matches[0].id);
            return true;
          }
          return false;
        }}
      />
      {matches.map((entry) => (
        <button key={entry.id} className="hub-button" onClick={() => launch(entry.id)}>
          {appIcon(entry.id, 20)}
          {entry.name}
        </button>
      ))}
      {matches.length ? undefined : <p>{word(locale, "no_results")}</p>}
    </section>
  );
}

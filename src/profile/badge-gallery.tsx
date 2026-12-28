import { signal, viewport } from "ziran";
import { Tabs } from "ziran/mui/tabs";
import { dateText } from "ziran/time/time";
import { ProfileAction, type Achievement, type AchievementRegistry } from "waozi/entity/profile";
import { t } from "../i18n/locale";
import { designSpacing } from "./theme";
import { badgeArt } from "./badge-art";
import "./badge-gallery.css";

// A badge to open as soon as the gallery is on screen.
let requested = "";

export function openBadge(id: string): void {
  requested = id;
}

function progress(item: Achievement) {
  return (item.awarded ? item.target : item.progress) + " / " + item.target;
}

function value(item: Achievement, locale: number) {
  if (!item.awarded) return progress(item);
  return t(locale, "badge_earned") + (item.earned_day > 0 ? " · " + dateText(item.earned_day) : "");
}

function galleryWidth() {
  return Math.min(580, Math.max(1, viewport().width - 24));
}

function galleryHeight() {
  return Math.max(1, Math.min(800, viewport().height - 32));
}

function tileEdge() {
  const width = galleryWidth();
  const columns = width < 280 ? 3 : width < 464 ? 4 : 5;
  const gap = designSpacing();
  return Math.max(1, Math.floor((width - 42 - gap * (columns - 1)) / columns));
}

export function BadgeGallery(props: {
  registry: AchievementRegistry;
  locale: () => number;
  active: () => boolean;
}) {
  const book = props.registry;
  const focus = signal("");
  const label = () => book.title(props.locale());
  const group = () => book.apps.find((app) => app.id === book.selected.value);
  const open = () => props.active() && book.current();
  const chosen = () => book.rows.value.find((item) => item.id === focus.value);
  const back = () => { focus.value = ""; };
  function close() {
    back();
    book.close();
  }
  function art(item: Achievement, edge: number) {
    const source = badgeArt[item.id];
    return source === undefined ? group()?.icon?.(item.icon_source) :
      <img src={source} alt="" width={edge} height={edge} />;
  }
  function tiles() {
    const edge = tileEdge();
    return book.rows.value.map((item) => tile(item, edge));
  }
  function tile(item: Achievement, edge: number) {
    return (
      <button type="button" key={item.id} id={"badge-" + item.id}
        className={item.awarded ? "badge-card earned" : "badge-card"}
        style={"width:" + edge + "px;height:" + edge + "px"}
        aria-label={item.title + ", " + value(item, props.locale())}
        onClick={() => { focus.value = item.id; }}>
        {item.awarded ? art(item, Math.max(1, edge - 6)) : (
          <svg width={28} height={28} viewBox="0 0 24 24" aria-hidden={true}>
            <path d="M7 10V7A5 5 0 0 1 17 7V10M5 10H19V21H5ZM12 15V17"
              fill="none" stroke="currentColor" stroke-width={2} stroke-linejoin="round" stroke-linecap="round" />
          </svg>
        )}
        <span className="badge-mark" when={item.awarded} aria-hidden={true}>✓</span>
      </button>
    );
  }
  function detail(item: Achievement) {
    const edge = Math.max(1, Math.min(240, galleryWidth() - 72, Math.floor(viewport().height * 0.35)));
    const ratio = item.awarded ? 1 : Math.min(1, item.progress / Math.max(1, item.target));
    return (
      <section className="badge-page" key={item.id}>
        <div className="badge-portrait">{art(item, edge)}</div>
        <h3>{item.title}</h3>
        <p>{item.description}</p>
        <div className="badge-meter" role="progressbar" aria-label={item.title}
          aria-valuenow={item.awarded ? item.target : item.progress} aria-valuemin={0} aria-valuemax={item.target}>
          <div style={"width:" + Math.floor(100 * ratio) + "%"} />
        </div>
        <strong>{value(item, props.locale())}</strong>
      </section>
    );
  }
  function openRequested(): void {
    const group = book.apps.find((app) => requested.startsWith(app.id + "."))
      ?? book.apps[0];
    if (group !== undefined) {
      book.select(group.id);
      focus.value = requested;
    }
    requested = "";
  }
  return (
    <div onFrame={(time) => {
      const asked = requested !== "" && props.active();
      if (asked) openRequested();
      const changed = book.frame(time, props.locale(), props.active());
      // A requested badge waits until the rows of its group are read.
      if (focus.value && (!open() || (!book.loading.value && !chosen()))) back();
      return changed || asked;
    }}>
      <ProfileAction id="entity-open-achievements" label={label} when={() => book.apps.length > 0}
        icon={<svg width={24} height={24} viewBox="0 0 24 24" aria-hidden={true}>
          <path d="M8 3H16V7C16 13 8 13 8 7ZM8 5H4C4 10 7 11 10 11M16 5H20C20 10 17 11 14 11M12 12V18M8 20H16"
            fill="none" stroke="currentColor" stroke-width={2} stroke-linecap="round" stroke-linejoin="round" />
        </svg>}
        onActivate={() => { back(); book.select(book.apps[0].id); }} />
      <dialog className="badge-book" id="entity-achievements" open={open()}
        aria-modal={true} aria-label={label()} width={galleryWidth()}
        height={galleryHeight()} style={"max-height:" + galleryHeight() + "px"} onCancel={close}>
        <div className="badge-strip">
          <h2>{label()}</h2>
          <button id="badge-close" type="button" aria-label={t(props.locale(), "apps_library_close")} onClick={close}>
            <svg width={21} height={21} viewBox="0 0 24 24" aria-hidden={true}>
              <path d="M5 5L19 19M5 19L19 5" stroke="currentColor" stroke-width={3} stroke-linecap="round" />
            </svg>
          </button>
        </div>
        <Tabs id="badge-tabs" label={label}
          items={() => book.apps.map((app) => ({ id: app.id, label: app.label(props.locale()) }))}
          value={() => book.selected.value} onChange={book.select} />
        <div className="badge-scroll" id="badge-scroll" key={book.selected.value} role="tabpanel" aria-label={group()?.label(props.locale()) ?? ""}>
          <div className="badge-grid">
            {tiles()}
          </div>
        </div>
        <div className="badge-tally" when={book.rows.value.length > 0}>
          {t(props.locale(), "badge_earned")} · {book.rows.value.filter((item) => item.awarded).length} / {book.rows.value.length}
        </div>
      </dialog>
      {/* A separate dialog keeps the collection mounted at its scroll position. */}
      <dialog id="badge-detail" className="badge-book" open={open() && chosen() !== undefined}
        aria-modal={true} aria-label={chosen()?.title ?? ""} width={galleryWidth()}
        height={galleryHeight()} style={"max-height:" + galleryHeight() + "px"} onCancel={back}>
        <div className="badge-strip">
          <button id="badge-back" type="button" aria-label={t(props.locale(), "breeze_guide_back")} onClick={back}>
            <svg width={24} height={24} viewBox="0 0 24 24" aria-hidden={true}>
              <path d="M10 5L3 12L10 19M3 12H21" fill="none" stroke="currentColor" stroke-width={2.4} stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </button>
          <h2>{group()?.label(props.locale()) ?? ""}</h2>
        </div>
        <div className="badge-scroll">
          {book.rows.value.filter((item) => item.id === focus.value).map(detail)}
        </div>
      </dialog>
    </div>
  );
}

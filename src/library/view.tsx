import { LinearProgress } from "ziran/mui/material";
import { Switch } from "ziran/mui/switch";
import {
  bounds,
  viewport,
  type Element,
  type KeyEvent,
  type PointerEvent
} from "ziran";
import { owner, word } from "../navigation/launcher-state";
import cover from "./tao-te-ching.png";
import {
  artwork,
  bookAuthor,
  bookTitle,
  chapters,
  glyphs,
  headingGap,
  headingLines,
  lineHeight,
  pictureGap,
  sampleRepeat,
  sampleSize,
  type Note,
  type Page
} from "./book";
import {
  activeNote,
  bookMetrics,
  changeMargin,
  changeSpacing,
  chooseExisting,
  chooseFace,
  closePanel,
  current,
  ensurePages,
  fontSizes,
  geometry,
  glyphId,
  hasTarget,
  layout,
  libraryBack as readerBack,
  libraryFrame,
  margins,
  noteIndex,
  notePage,
  openBook,
  openChapter,
  openPanel,
  page,
  pageNotes,
  reader,
  reading as readerOpen,
  resize,
  revision,
  select,
  setHighlight,
  setNote,
  spacings,
  swipeCancel,
  swipeEnd,
  swipeStart,
  toggleDark,
  toggleImages,
  toolbarHeight,
  turn
} from "./reader";
import "./view.css";

export const reading = readerOpen;

export function libraryBack(): boolean {
  return readerBack();
}

const icons: Record<string, string> = {
  back: "M15 5L8 12L15 19",
  previous: "M15 5L8 12L15 19",
  next: "M9 5L16 12L9 19",
  notes: "M4 20H8L19 9L15 5L4 16Z M13 7L17 11",
  font: "M3 19L8.5 5L14 19 M5.2 14H11.8 M16 12.5C16.6 11.4 17.6 11 18.6 11C20 11 21 11.9 21 13.4V19 M21 15.2C18.2 15.2 16 15.6 16 17.3C16 18.5 17 19.2 18.3 19C19.9 18.8 21 17.6 21 16",
  layout: "M5 3H19V21H5Z M9 7H15 M9 11H15 M9 15H13",
  contents: "M9 6H20 M9 12H20 M9 18H20 M4 6H5 M4 12H5 M4 18H5",
  dark: "M20 14.5A8 8 0 1 1 9.5 4A6.5 6.5 0 0 0 20 14.5Z",
  light:
    "M12 8A4 4 0 1 0 12 16A4 4 0 1 0 12 8Z M12 2V4 M12 20V22 M2 12H4 M20 12H22 M4.9 4.9L6.3 6.3 M17.7 17.7L19.1 19.1 M4.9 19.1L6.3 17.7 M17.7 6.3L19.1 4.9",
  images: "M4 5H20V19H4Z M4 16L9 11L13 15L15.5 12.5L20 17 M15 8.5A1.5 1.5 0 1 0 15 8.6"
};

function Icon(props: { name: string }) {
  return (
    <svg width={24} height={24} viewBox="0 0 24 24" aria-hidden={true}>
      <path
        d={icons[props.name]}
        stroke="currentColor"
        stroke-width={2}
        stroke-linecap="round"
        stroke-linejoin="round"
        fill="none"
      />
    </svg>
  );
}

function Tool(props: {
  name: string;
  label: string;
  pressed?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      id={"library-tool-" + props.name}
      className={props.pressed ? "library-tool library-pressed" : "library-tool"}
      aria-label={props.label}
      aria-pressed={props.pressed}
      disabled={props.disabled}
      onClick={() => {
        props.onClick();
        return true;
      }}
    >
      <Icon name={props.name} />
    </button>
  );
}

function Jacket(props: { width: number; height: number; label: number }) {
  const inset = Math.max(3, Math.round(props.label * 0.03));
  const title = Math.max(8, Math.round(props.label * 0.105));
  const author = Math.max(7, Math.round(props.label * 0.075));
  return (
    <div
      className="library-jacket"
      style={"width:" + props.width + "px;height:" + props.height + "px"}
    >
      <img src={cover} alt="" width={props.width} height={props.height} />
      <div
        className="library-label"
        style={
          "margin-top:" +
          (inset - props.height) +
          "px;margin-left:" +
          inset +
          "px;width:" +
          Math.max(1, props.width - inset * 2) +
          "px;height:" +
          Math.round(props.height * 0.3) +
          "px;padding-top:" +
          inset * 2 +
          "px"
        }
      >
        <p
          style={
            "font-size:" + title + "px;line-height:" + Math.round(title * 1.2) + "px"
          }
        >
          {bookTitle}
        </p>
        <p
          style={
            "font-size:" + author + "px;line-height:" + Math.round(author * 1.3) + "px"
          }
        >
          {bookAuthor}
        </p>
      </div>
    </div>
  );
}

function Measurements(props: { face: number }) {
  const face = props.face;
  return (
    <div className="library-measure" aria-hidden={true}>
      <div
        className={
          face === 1 ? "library-measure-face library-serif" : "library-measure-face"
        }
      >
        {glyphs.map((glyph, index) => {
          let sample = "";
          for (let count = 0; count < sampleRepeat; count++) {
            sample += glyph;
          }
          return (
            <span
              key={String(index)}
              id={glyphId(face, index)}
              data-ziran-measure="retain"
              style={"font-size:" + sampleSize + "px"}
            >
              {sample}
            </span>
          );
        })}
      </div>
    </div>
  );
}

function Shelf() {
  const view = viewport();
  const width = Math.max(240, Math.min(680, view.width - 32));
  const coverWidth = Math.max(96, Math.min(160, Math.floor((width - 64) / 3)));
  const coverHeight = Math.round(coverWidth * 1.5);
  const rowHeight = coverHeight + 64;
  const rows = Math.max(2, Math.ceil((view.height - 220) / rowHeight));
  const shelves: number[] = [];
  for (let row = 0; row < rows; row++) {
    shelves.push(row);
  }
  return (
    <div className="library-shelf">
      {shelves.map((row) => (
        <div key={"row-" + row} className="library-row">
          <div className="library-books" style={"height:" + (coverHeight + 28) + "px"}>
            {row === 0 ? (
              <button
                id="library-book-0"
                className="library-book"
                aria-label={bookTitle + ", " + bookAuthor}
                disabled={!current()}
                onClick={() => {
                  const box = bounds("library-book-0");
                  openBook(
                    box === undefined
                      ? undefined
                      : { x: box.x, y: box.y, width: coverWidth, height: coverHeight }
                  );
                  return true;
                }}
              >
                <div
                  className="library-block"
                  style={
                    "width:" + coverWidth + "px;height:" + (coverHeight - 3) + "px"
                  }
                />
                <Jacket width={coverWidth} height={coverHeight} label={coverWidth} />
                <div className="library-spine" style={"height:" + coverHeight + "px"} />
                <div className="library-gloss" style={"height:" + coverHeight + "px"} />
              </button>
            ) : undefined}
          </div>
          <div className="library-board" />
          <div className="library-board-shadow" />
        </div>
      ))}
    </div>
  );
}

function smooth(value: number): number {
  const clamped = Math.min(1, Math.max(0, value));
  return clamped * clamped * (3 - 2 * clamped);
}

function Opening() {
  const shape = geometry();
  const width = Math.min(260, shape.column);
  const targetX = (shape.width - width) / 2;
  const targetY = toolbarHeight + 24;
  const lift = smooth(reader.progress / 0.45);
  const fold = smooth((reader.progress - 0.45) / 0.55);
  const x = reader.fromX + (targetX - reader.fromX) * lift;
  const y = reader.fromY + (targetY - reader.fromY) * lift;
  const full = reader.fromWidth + (width - reader.fromWidth) * lift;
  const height = reader.fromHeight + (width * 1.5 - reader.fromHeight) * lift;
  const shown = Math.max(1, Math.round(full * (1 - fold)));
  return (
    <div className="library-opening" style={"height:" + shape.height + "px"}>
      <div
        className="library-moving"
        style={
          "margin-left:" +
          Math.round(x) +
          "px;margin-top:" +
          Math.round(y) +
          "px;width:" +
          shown +
          "px;height:" +
          Math.round(height) +
          "px"
        }
      >
        <Jacket width={shown} height={Math.round(height)} label={Math.round(full)} />
      </div>
    </div>
  );
}

function marks(target: Page, notes: Note[]): number[] {
  const ranges: number[] = [];
  for (let index = 0; index < notes.length; index++) {
    const note = notes[index];
    if (!note.highlight) {
      continue;
    }
    const start = Math.max(note.start, target.start) - target.start;
    const end = Math.min(note.end, target.end) - target.start;
    if (end <= start) {
      continue;
    }
    let place = ranges.length;
    ranges.push(start);
    ranges.push(end);
    while (place > 0 && ranges[place - 2] > start) {
      ranges[place] = ranges[place - 2];
      ranges[place + 1] = ranges[place - 1];
      place -= 2;
    }
    ranges[place] = start;
    ranges[place + 1] = end;
  }
  const merged: number[] = [];
  for (let index = 0; index < ranges.length; index += 2) {
    const last = merged.length - 1;
    if (last > 0 && ranges[index] <= merged[last]) {
      merged[last] = Math.max(merged[last], ranges[index + 1]);
    } else {
      merged.push(ranges[index]);
      merged.push(ranges[index + 1]);
    }
  }
  return merged;
}

function PageText(props: { target: Page; style: string }) {
  const text = chapters[props.target.chapter].body.slice(
    props.target.start,
    props.target.end
  );
  const ranges = marks(props.target, pageNotes(props.target));
  const parts: Element[] = [];
  let at = 0;
  for (let index = 0; index < ranges.length; index += 2) {
    if (ranges[index] > at) {
      parts.push(<span key={"plain-" + index}>{text.slice(at, ranges[index])}</span>);
    }
    parts.push(
      <span key={"mark-" + index} className="library-mark">
        {text.slice(ranges[index], ranges[index + 1])}
      </span>
    );
    at = ranges[index + 1];
  }
  if (at < text.length) {
    parts.push(<span key="plain-end">{text.slice(at)}</span>);
  }
  return (
    <p id="library-page-text" className="library-text" style={props.style}>
      {parts}
    </p>
  );
}

function PageView() {
  const shape = geometry();
  const target = page();
  const book = chapters[target.chapter];
  const size = reader.size;
  const line = lineHeight(size, reader.spacing);
  const textStyle = "font-size:" + size + "px;line-height:" + line + "px";
  let content: Element;
  if (target.picture) {
    const metrics = bookMetrics();
    const titleSize = size + 4;
    const titleLine = lineHeight(titleSize, reader.spacing);
    const titleLines =
      metrics !== undefined
        ? headingLines(metrics, target.chapter, layout(), titleSize)
        : 1;
    const side = Math.max(
      0,
      Math.min(shape.column, shape.page - titleLines * titleLine - pictureGap)
    );
    content = (
      <div className="library-picture" style={"height:" + shape.page + "px"}>
        <img
          src={artwork[target.chapter]}
          alt={book.title}
          width={side}
          height={side}
        />
        <p
          className="library-heading"
          style={
            "font-size:" +
            titleSize +
            "px;line-height:" +
            titleLine +
            "px;margin-top:" +
            pictureGap +
            "px"
          }
        >
          {book.title}
        </p>
      </div>
    );
  } else {
    content = (
      <div className="library-words">
        {!reader.images && target.start === 0 ? (
          <p
            className="library-heading"
            style={textStyle + ";margin-bottom:" + headingGap + "px"}
          >
            {book.title}
          </p>
        ) : undefined}
        <PageText target={target} style={textStyle} />
      </div>
    );
  }
  return (
    <div
      id="library-page"
      className="library-stage"
      style={"height:" + (shape.page + 16) + "px"}
      onPointerDown={(event: PointerEvent) => swipeStart(event.clientX, event.clientY)}
      onPointerUp={(event: PointerEvent) => swipeEnd(event.clientX, event.clientY)}
      onPointerCancel={() => swipeCancel()}
    >
      <div
        className="library-column"
        style={"width:" + shape.column + "px;height:" + shape.page + "px"}
      >
        {content}
      </div>
    </div>
  );
}

function Stepper(props: {
  label: string;
  value: number;
  minimum: number;
  maximum: number;
  step: number;
  change: (step: number) => void;
}) {
  return (
    <div className="library-setting">
      <p className="library-setting-label">{props.label}</p>
      <div className="library-stepper">
        <button
          className="library-step"
          aria-label={props.label + " −"}
          disabled={props.value <= props.minimum}
          onClick={() => {
            props.change(-props.step);
            return true;
          }}
        >
          −
        </button>
        <p className="library-step-value">{String(props.value)}</p>
        <button
          className="library-step"
          aria-label={props.label + " +"}
          disabled={props.value >= props.maximum}
          onClick={() => {
            props.change(props.step);
            return true;
          }}
        >
          +
        </button>
      </div>
    </div>
  );
}

function Choice(props: {
  key?: string;
  label: string;
  selected: boolean;
  onClick: () => void;
  id?: string;
}) {
  return (
    <button
      key={props.key}
      id={props.id}
      className={props.selected ? "library-choice library-selected" : "library-choice"}
      style={fill()}
      aria-pressed={props.selected}
      onClick={() => {
        props.onClick();
        return true;
      }}
    >
      {props.label}
    </button>
  );
}

function fill(): string {
  return "width:" + (geometry().column - 4) + "px";
}

function quote(note: { start: number; end: number }, chapter: number): string {
  const passage = chapters[chapter].body.slice(note.start, note.end);
  const flat = passage.split("\n").join(" ");
  return "“" + (flat.length > 120 ? flat.slice(0, 117) + "…" : flat) + "”";
}

function NotesPanel(props: { text: (id: string) => string }) {
  const target = notePage();
  if (target === undefined) {
    return <p className="library-hint">{props.text("library_select_passage")}</p>;
  }
  const passage = chapters[target.chapter].body.slice(target.start, target.end);
  const active = activeNote();
  const selected =
    active !== undefined
      ? quote(active, target.chapter)
      : reader.selectEnd > reader.selectStart
        ? quote({ start: reader.selectStart, end: reader.selectEnd }, target.chapter)
        : "";
  const others = pageNotes(target);
  return (
    <div className="library-panel-body">
      <p className="library-setting-label">{props.text("library_select_passage")}</p>
      <textarea
        id="library-passage"
        className="library-field library-passage"
        style={fill()}
        readOnly={true}
        aria-label={props.text("library_select_passage")}
        value={passage}
        onSelectionChange={(event) => select(event.anchor, event.caret)}
      />
      {selected !== "" ? <p className="library-quote">{selected}</p> : undefined}
      <div className="library-switch">
        <p className="library-setting-label library-grow">
          {props.text("library_highlight")}
        </p>
        <Switch
          id="library-highlight"
          label={() => props.text("library_highlight")}
          checked={() => {
            const note = activeNote();
            return note !== undefined && note.highlight;
          }}
          disabled={() => !hasTarget()}
          onChange={(checked) => setHighlight(checked)}
        />
      </div>
      <textarea
        id="library-note"
        className="library-field library-note"
        style={fill()}
        aria-label={props.text("library_note")}
        placeholder={props.text("library_note")}
        disabled={!hasTarget()}
        value={active !== undefined ? active.note : ""}
        onInput={(value: string) => setNote(value)}
      />
      {others.map((note) => {
        const index = noteIndex(note);
        if (index === reader.active || (note.note === "" && !note.highlight)) {
          return undefined;
        }
        return (
          <button
            key={"note-" + index}
            className="library-other"
            style={fill()}
            onClick={() => {
              chooseExisting(index);
              return true;
            }}
          >
            <p className="library-quote">{quote(note, target.chapter)}</p>
            {note.note !== "" ? (
              <p className="library-other-note">{note.note}</p>
            ) : undefined}
          </button>
        );
      })}
    </div>
  );
}

function FontPanel(props: { text: (id: string) => string }) {
  return (
    <div className="library-panel-body">
      <Stepper
        label={props.text("library_font_size")}
        value={reader.size}
        minimum={fontSizes.minimum}
        maximum={fontSizes.maximum}
        step={fontSizes.step}
        change={resize}
      />
      <p className="library-setting-label">{props.text("library_typeface")}</p>
      <div className="library-choices">
        <Choice
          label={props.text("library_font_system")}
          selected={reader.face === 0}
          onClick={() => chooseFace(0)}
        />
        <Choice
          label={props.text("library_serif")}
          selected={reader.face === 1}
          onClick={() => chooseFace(1)}
        />
      </div>
    </div>
  );
}

function LayoutPanel(props: { text: (id: string) => string }) {
  return (
    <div className="library-panel-body">
      <Stepper
        label={props.text("library_margins")}
        value={reader.margin}
        minimum={margins.minimum}
        maximum={margins.maximum}
        step={margins.step}
        change={changeMargin}
      />
      <Stepper
        label={props.text("library_line_spacing")}
        value={reader.spacing}
        minimum={spacings.minimum}
        maximum={spacings.maximum}
        step={spacings.step}
        change={changeSpacing}
      />
    </div>
  );
}

function ContentsPanel() {
  const chapter = reader.pages.length > 0 ? page().chapter : -1;
  return (
    <div className="library-panel-body">
      {chapters.map((book, index) => {
        const choice = (
          <Choice
            key={"chapter-" + index}
            id={"library-chapter-" + index}
            label={book.title}
            selected={index === chapter}
            onClick={() => openChapter(index)}
          />
        );
        // Reveal the current chapter without making Enter restart it.
        return index === chapter ? (
          <div key={"current-" + index} id="library-current-chapter" tabIndex={-1}>
            {choice}
          </div>
        ) : choice;
      })}
    </div>
  );
}

const panelTitles: Record<string, string> = {
  notes: "library_annotations",
  font: "library_font",
  layout: "library_layout",
  contents: "library_contents"
};

function Panel(props: { text: (id: string) => string }) {
  const shape = geometry();
  const panel = reader.panel;
  return (
    <div className="library-panel" style={"height:" + (shape.page + 16) + "px"}>
      <div className="library-panel-column" style={"width:" + shape.column + "px"}>
        <div className="library-panel-head">
          <p className="library-panel-title">{props.text(panelTitles[panel])}</p>
          <button
            className="library-close"
            onClick={() => {
              closePanel();
              return true;
            }}
          >
            {props.text("library_close")}
          </button>
        </div>
        <div
          key={"panel-" + panel}
          className="library-panel-scroll"
          style={"height:" + (shape.page - 48) + "px"}
        >
          {panel === "notes" ? <NotesPanel text={props.text} /> : undefined}
          {panel === "font" ? <FontPanel text={props.text} /> : undefined}
          {panel === "layout" ? <LayoutPanel text={props.text} /> : undefined}
          {panel === "contents" ? <ContentsPanel /> : undefined}
        </div>
      </div>
    </div>
  );
}

function Toolbar(props: { text: (id: string) => string }) {
  const panel = reader.panel;
  return (
    <div className="library-toolbar">
      <Tool
        name="back"
        label={props.text("back_button")}
        onClick={() => readerBack()}
      />
      <div className="library-grow" />
      <Tool
        name="notes"
        label={props.text("library_annotations")}
        pressed={panel === "notes"}
        onClick={() => openPanel("notes")}
      />
      <Tool
        name="font"
        label={props.text("library_font")}
        pressed={panel === "font"}
        onClick={() => openPanel("font")}
      />
      <Tool
        name="layout"
        label={props.text("library_layout")}
        pressed={panel === "layout"}
        onClick={() => openPanel("layout")}
      />
      <Tool
        name="contents"
        label={props.text("library_contents")}
        pressed={panel === "contents"}
        onClick={() => openPanel("contents")}
      />
      <Tool
        name={reader.dark ? "light" : "dark"}
        label={props.text(reader.dark ? "library_light" : "library_dark")}
        onClick={toggleDark}
      />
      <Tool
        name="images"
        label={props.text(
          reader.images ? "library_hide_images" : "library_show_images"
        )}
        pressed={reader.images}
        onClick={toggleImages}
      />
    </div>
  );
}

function Footer(props: { text: (id: string) => string }) {
  const count = reader.pages.length;
  return (
    <div className="library-footer">
      <Tool
        name="previous"
        label={props.text("previous")}
        disabled={reader.index <= 0}
        onClick={() => turn(reader.index - 1)}
      />
      <p className="library-count">{reader.index + 1 + " / " + count}</p>
      <Tool
        name="next"
        label={props.text("next")}
        disabled={reader.index + 1 >= count}
        onClick={() => turn(reader.index + 1)}
      />
    </div>
  );
}

function keys(event: KeyEvent): boolean {
  if (reader.panel !== "" || reader.opening || event.ctrlKey || event.altKey) {
    return false;
  }
  if (event.key === "ArrowRight" || event.key === "PageDown") {
    turn(reader.index + 1);
    return true;
  }
  if (event.key === "ArrowLeft" || event.key === "PageUp") {
    turn(reader.index - 1);
    return true;
  }
  return false;
}

function Reader(props: { text: (id: string) => string }) {
  const shape = geometry();
  const ready = ensurePages();
  let body: Element;
  if (reader.opening) {
    body = <Opening />;
  } else if (!ready) {
    body = (
      <div className="library-stage" style={"height:" + (shape.page + 16) + "px"}>
        <LinearProgress aria-label={bookTitle} />
      </div>
    );
  } else if (reader.panel !== "") {
    body = <Panel text={props.text} />;
  } else {
    body = <PageView />;
  }
  return (
    <dialog
      id="library-reader"
      className={
        "library-reader" +
        (reader.dark ? " library-dark" : "") +
        (reader.face === 1 ? " library-serif" : "")
      }
      open={true}
      aria-label={bookTitle}
      width={shape.width}
      height={shape.height}
      style={"max-height:" + shape.height + "px;max-width:" + shape.width + "px"}
      onCancel={() => {
        readerBack();
      }}
    >
      <div
        id="library-reader-keys"
        className="library-frame"
        tabIndex={0}
        style={"height:" + shape.height + "px"}
        onKeyDown={keys}
      >
        {reader.opening ? undefined : <Toolbar text={props.text} />}
        {body}
        {reader.opening || !ready ? undefined : <Footer text={props.text} />}
      </div>
    </dialog>
  );
}

export function Library(props: { locale: number }) {
  const text = (id: string) => word(props.locale, id);
  return (
    <section
      className="library"
      data-revision={String(revision.value)}
      onFrame={libraryFrame}
    >
      {owner.value && current() ? (
        <Shelf />
      ) : (
        <LinearProgress aria-label={text("app_name_library")} />
      )}
      {current() && bookMetrics() === undefined ? (
        <Measurements face={reader.face} />
      ) : undefined}
      {readerOpen.value && current() ? <Reader text={text} /> : undefined}
    </section>
  );
}

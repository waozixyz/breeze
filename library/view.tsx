// Original Breeze English edition, based on J. H. McDonald's 1996 public-domain
// translation and checked against James Legge (1891) and the Wang Bi text.
import { readData, signal, writeData } from "ziran";
import { owner, accountKey, word } from "../launcher-state";
import cover from "./tao-te-ching.png";
import book from "./tao-te-ching.txt";
import "./view.css";

const scope = signal("");
const chapter = signal(0);
const size = signal(18);
const showing = signal("read");
const note = signal("");
const saved = signal("");
const search = signal("");
let chapters: string[] = [];

function key(field: string) {
  return "tao-" + scope.value + "-" + field;
}

function current() {
  return scope.value !== "" && scope.value === accountKey();
}

function write(field: string, value: string | number) {
  if (current()) {
    writeData("breeze", key(field), value);
  }
}

function readNote() {
  saved.value = readData("breeze", key("note-" + chapter.value), "");
  note.value = saved.value;
}

function frame(): boolean {
  if (!owner.value || scope.value === owner.value || owner.value !== accountKey()) {
    return false;
  }
  scope.value = owner.value;
  if (!chapters.length) {
    chapters = book.trim().split("\n***\n");
  }
  chapter.value = Math.min(
    chapters.length - 1,
    Math.max(0, Math.floor(readData("breeze", key("chapter"), 0)))
  );
  size.value = Math.min(28, Math.max(14, readData("breeze", key("size"), 18)));
  search.value = "";
  showing.value = "read";
  readNote();
  return true;
}

function saveNote() {
  write("note-" + chapter.value, note.value);
  saved.value = note.value;
}

function turn(to: number) {
  if (!current() || to < 0 || to >= chapters.length) {
    return;
  }
  if (note.value !== saved.value) {
    saveNote();
  }
  chapter.value = to;
  write("chapter", to);
  showing.value = "read";
  search.value = "";
  readNote();
}

function resize(change: number) {
  size.value = Math.min(28, Math.max(14, size.value + change));
  write("size", size.value);
}

export function Library(props: { locale: number }) {
  if (!owner.value || scope.value !== owner.value || !chapters.length) {
    return <div onFrame={frame}>…</div>;
  }
  const text = (id: string) => word(props.locale, id);
  const index = chapter.value;
  const section = chapters[index];
  const split = section.indexOf("\n");
  const contents = showing.value === "contents";
  const query = search.value.trim().toLowerCase();
  function controls() {
    return (
      <div className="breeze-row">
        <button
          className="hub-icon"
          aria-label={text("previous")}
          disabled={index === 0}
          onClick={() => turn(index - 1)}
        >
          ←
        </button>
        <button
          className="hub-button hub-expand"
          onClick={() => {
            showing.value = contents ? "read" : "contents";
          }}
        >
          {text("library_contents") + "  ·  " + (index + 1) + " / " + chapters.length}
        </button>
        <button
          className="hub-icon"
          aria-label={text("next")}
          disabled={index + 1 === chapters.length}
          onClick={() => turn(index + 1)}
        >
          →
        </button>
      </div>
    );
  }
  return (
    <section
      key={scope.value + "-" + index + "-" + showing.value}
      className="breeze-column"
      onFrame={frame}
    >
      <div className="breeze-row library-book">
        <img src={cover} alt="" width={56} height={84} />
        <h2 className="hub-expand">Tao Te Ching</h2>
        <button
          className="hub-icon"
          aria-label={text("library_font_size") + " −"}
          onClick={() => resize(-2)}
        >
          A−
        </button>
        <button
          className="hub-icon"
          aria-label={text("library_font_size") + " +"}
          onClick={() => resize(2)}
        >
          A+
        </button>
      </div>
      {controls()}
      {contents ? (
        <div className="breeze-column">
          <input
            className="hub-input"
            aria-label={text("library_contents")}
            placeholder={text("library_contents")}
            value={search.value}
            onInput={(value) => {
              search.value = value;
            }}
          />
          {chapters.map((item, at) =>
            !query || item.toLowerCase().includes(query) ? (
              <button
                className={at === index ? "hub-button hub-primary" : "hub-button"}
                key={String(at)}
                onClick={() => turn(at)}
              >
                {at + 1 + ". " + item.slice(0, item.indexOf("\n"))}
              </button>
            ) : undefined
          )}
        </div>
      ) : (
        <div className="hub-panel library-chapter">
          <h2>{section.slice(0, split)}</h2>
          {section
            .slice(split + 1)
            .split("\n\n")
            .map((para, at) => (
              <p
                key={String(at)}
                style={
                  "font-size:" +
                  size.value +
                  "px;line-height:" +
                  Math.round(size.value * 1.48) +
                  "px"
                }
              >
                {para}
              </p>
            ))}
          <input
            className="hub-input"
            value={note.value}
            aria-label={text("library_note")}
            placeholder={text("library_note")}
            onInput={(value) => {
              note.value = value;
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                saveNote();
                return true;
              }
              return false;
            }}
          />
          {note.value !== saved.value ? (
            <button className="hub-button hub-primary" onClick={saveNote}>
              {text("save_button")}
            </button>
          ) : undefined}
          {controls()}
        </div>
      )}
    </section>
  );
}

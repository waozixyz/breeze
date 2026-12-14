import { bounds, focus, readData, signal, viewport, writeData } from "ziran";
import { profileTheme } from "waozi/entity/profile";
import { accountKey, owner } from "../launcher-state";
import {
  chapters,
  decodeNotes,
  encodeNotes,
  glyphs,
  measureBook,
  pageFor,
  paginate,
  sampleRepeat,
  type Layout,
  type Metrics,
  type Note,
  type Page
} from "./book";

export const reading = signal(false);
export const revision = signal(0);

export const toolbarHeight = 56;
const footerHeight = 48;
const pagePadding = 8;
const widestColumn = 680;
const openingTime = 320;

export const fontSizes = { minimum: 14, maximum: 36, step: 1, standard: 21 };
export const margins = { minimum: 12, maximum: 56, step: 4, standard: 24 };
export const spacings = { minimum: 2, maximum: 20, step: 2, standard: 8 };

export const reader = {
  scope: "",
  size: fontSizes.standard,
  face: 0,
  margin: margins.standard,
  spacing: spacings.standard,
  dark: false,
  images: true,
  chapter: 0,
  offset: 0,
  picture: true,
  pages: [] as Page[],
  index: 0,
  layoutKey: "",
  safety: 1.04,
  panel: "",
  opening: false,
  openStart: -1,
  progress: 0,
  fromX: 0,
  fromY: 0,
  fromWidth: 0,
  fromHeight: 0,
  notes: [] as Note[],
  notesChapter: -1,
  active: -1,
  selectStart: 0,
  selectEnd: 0,
  swiping: false,
  swipeX: 0,
  swipeY: 0
};

const metrics: Metrics[] = [];
const measured: boolean[] = [false, false];

function changed() {
  revision.value = revision.value + 1;
}

function key(field: string): string {
  return "tao-" + reader.scope + "-" + field;
}

export function current(): boolean {
  return reader.scope !== "" && reader.scope === accountKey();
}

function write(field: string, value: string | number) {
  if (current()) {
    writeData("breeze", key(field), value);
  }
}

function bounded(
  value: number,
  range: { minimum: number; maximum: number },
  standard: number
) {
  if (!(value >= range.minimum && value <= range.maximum)) {
    return standard;
  }
  return Math.round(value);
}

function readPosition() {
  const saved = readData("breeze", key("position"), "");
  const parts = saved.split(" ");
  const chapter = parts.length === 3 ? Number(parts[0]) : -1;
  if (chapter >= 0 && chapter < chapters.length && Math.floor(chapter) === chapter) {
    const offset = Number(parts[1]);
    reader.chapter = chapter;
    reader.offset =
      offset >= 0 && offset < chapters[chapter].body.length ? Math.floor(offset) : 0;
    reader.picture = parts[2] === "1";
    return;
  }
  const legacy = Math.floor(readData("breeze", key("chapter"), 0));
  reader.chapter = Math.min(chapters.length - 1, Math.max(0, legacy));
  reader.offset = 0;
  reader.picture = true;
}

function load() {
  reader.scope = owner.value;
  reader.size = bounded(
    readData("breeze", key("size"), fontSizes.standard),
    fontSizes,
    fontSizes.standard
  );
  reader.face = readData<number>("breeze", key("face"), 0) === 1 ? 1 : 0;
  reader.margin = bounded(
    readData("breeze", key("margin"), margins.standard),
    margins,
    margins.standard
  );
  reader.spacing = bounded(
    readData("breeze", key("spacing"), spacings.standard),
    spacings,
    spacings.standard
  );
  const appearance = profileTheme().result.value;
  const night = appearance.state === "ready" && appearance.theme.mode === "dark";
  reader.dark = readData("breeze", key("dark"), night ? 1 : 0) === 1;
  reader.images = readData<number>("breeze", key("images"), 1) !== 0;
  readPosition();
  reader.layoutKey = "";
  reader.pages = [];
  reader.index = 0;
  reader.panel = "";
  reader.opening = false;
  reader.notesChapter = -1;
  reader.notes = [];
  reader.active = -1;
  reader.selectStart = 0;
  reader.selectEnd = 0;
  reading.value = false;
}

export interface Geometry {
  width: number;
  height: number;
  column: number;
  page: number;
}

export function geometry(): Geometry {
  const view = viewport();
  const width = Math.max(1, Math.floor(view.width));
  const height = Math.max(1, Math.floor(view.height));
  const column = Math.max(60, Math.min(widestColumn, width - reader.margin * 2));
  const page = Math.max(60, height - toolbarHeight - footerHeight - pagePadding * 2);
  return { width: width, height: height, column: column, page: page };
}

export function layout(): Layout {
  const shape = geometry();
  return {
    size: reader.size,
    spacing: reader.spacing,
    width: shape.column,
    height: shape.page,
    images: reader.images,
    safety: reader.safety
  };
}

export function bookMetrics(): Metrics | undefined {
  return measured[reader.face] ? metrics[reader.face] : undefined;
}

export function measuring(face: number): boolean {
  return !measured[face];
}

export function glyphId(face: number, index: number): string {
  return "library-glyph-" + face + "-" + index;
}

function readMeasurements(): boolean {
  let done = false;
  for (let face = 0; face < 2; face++) {
    if (measured[face]) {
      continue;
    }
    const widths: number[] = [];
    let complete = true;
    for (let index = 0; index < glyphs.length; index++) {
      const box = bounds(glyphId(face, index));
      if (box === undefined || !(box.width > 0)) {
        complete = false;
        break;
      }
      const code = glyphs[index].charCodeAt(0);
      while (widths.length <= code) {
        widths.push(0);
      }
      widths[code] = box.width / sampleRepeat;
    }
    if (complete) {
      const found = measureBook(widths);
      while (metrics.length <= face) {
        metrics.push(found);
      }
      metrics[face] = found;
      measured[face] = true;
      done = true;
    }
  }
  return done;
}

function anchor(page: Page) {
  reader.chapter = page.chapter;
  reader.offset = page.start;
  reader.picture = page.picture;
}

export function ensurePages(): boolean {
  // Keep selection offsets relative to the same passage while the keyboard
  // changes the viewport. Reflow when the annotation editor closes.
  if (reader.panel === "notes" && reader.pages.length > 0) {
    return true;
  }
  const found = bookMetrics();
  if (found === undefined) {
    return false;
  }
  const shape = layout();
  const next =
    shape.size +
    "-" +
    shape.spacing +
    "-" +
    shape.width +
    "-" +
    shape.height +
    "-" +
    shape.images +
    "-" +
    shape.safety +
    "-" +
    reader.face;
  if (next !== reader.layoutKey) {
    reader.pages = paginate(found, shape);
    reader.index = pageFor(reader.pages, reader.chapter, reader.offset, reader.picture);
    reader.layoutKey = next;
  }
  return reader.pages.length > 0;
}

export function page(): Page {
  return reader.pages[reader.index];
}

function savePosition() {
  write(
    "position",
    reader.chapter + " " + reader.offset + " " + (reader.picture ? "1" : "0")
  );
  write("chapter", reader.chapter);
}

function notesRecord(chapter: number): string {
  return "notes-" + chapter;
}

function loadNotes(chapter: number) {
  if (reader.notesChapter === chapter) {
    return;
  }
  reader.notesChapter = chapter;
  const saved = readData("breeze", key(notesRecord(chapter)), "none");
  if (saved !== "none") {
    reader.notes = decodeNotes(saved);
  } else {
    const legacy = readData("breeze", key("note-" + chapter), "");
    reader.notes =
      legacy.length > 0
        ? [
            {
              start: 0,
              end: chapters[chapter].body.length,
              highlight: false,
              note: legacy
            }
          ]
        : [];
  }
  reader.active = -1;
  reader.selectStart = 0;
  reader.selectEnd = 0;
}

function saveNotes() {
  if (reader.notesChapter < 0) {
    return;
  }
  write(notesRecord(reader.notesChapter), encodeNotes(reader.notes));
  write("note-" + reader.notesChapter, "");
}

export function notePage(): Page | undefined {
  if (reader.pages.length === 0) {
    return undefined;
  }
  const shown = page();
  if (!shown.picture) {
    return shown;
  }
  const next = reader.pages[reader.index + 1];
  return next !== undefined && next.chapter === shown.chapter ? next : undefined;
}

function chooseNote(target: Page) {
  loadNotes(target.chapter);
  reader.active = -1;
  for (let index = 0; index < reader.notes.length; index++) {
    const note = reader.notes[index];
    if (note.start < target.end && note.end > target.start) {
      reader.active = index;
      return;
    }
  }
}

export function turn(index: number) {
  if (
    !current() ||
    index < 0 ||
    index >= reader.pages.length ||
    index === reader.index
  ) {
    return;
  }
  reader.index = index;
  anchor(reader.pages[index]);
  savePosition();
  reader.selectStart = 0;
  reader.selectEnd = 0;
  reader.active = -1;
  changed();
}

export function openChapter(chapter: number) {
  if (!ensurePages()) {
    return;
  }
  turn(pageFor(reader.pages, chapter, 0, reader.images));
  closePanel();
}

export function openBook(
  from: { x: number; y: number; width: number; height: number } | undefined
) {
  if (!current()) {
    return;
  }
  const shape = geometry();
  reader.fromWidth = from !== undefined ? from.width : 120;
  reader.fromHeight = from !== undefined ? from.height : 180;
  reader.fromX = from !== undefined ? from.x : (shape.width - reader.fromWidth) / 2;
  reader.fromY = from !== undefined ? from.y : shape.height / 2;
  reader.opening = true;
  reader.openStart = -1;
  reader.progress = 0;
  reader.panel = "";
  reader.swiping = false;
  reading.value = true;
  focus("library-reader-keys");
  changed();
}

export function closeBook() {
  saveNotes();
  reader.panel = "";
  reader.opening = false;
  reading.value = false;
  changed();
}

export function libraryBack(): boolean {
  if (!reading.value) {
    return false;
  }
  if (reader.panel !== "") {
    closePanel();
  } else {
    closeBook();
  }
  return true;
}

export function openPanel(panel: string) {
  if (reader.panel === panel) {
    closePanel();
    return;
  }
  reader.panel = panel;
  reader.swiping = false;
  if (panel === "notes") {
    const target = notePage();
    if (target !== undefined) {
      chooseNote(target);
    }
    reader.selectStart = 0;
    reader.selectEnd = 0;
  }
  if (panel === "contents" && reader.pages.length > 0) {
    focus("library-chapter-" + page().chapter);
  }
  changed();
}

export function closePanel() {
  saveNotes();
  reader.panel = "";
  focus("library-reader-keys");
  changed();
}

function setting(field: string, value: number) {
  write(field, value);
  changed();
}

export function resize(step: number) {
  const next = reader.size + step;
  if (next < fontSizes.minimum || next > fontSizes.maximum) {
    return;
  }
  reader.size = next;
  setting("size", next);
}

export function chooseFace(face: number) {
  reader.face = face;
  setting("face", face);
}

export function changeMargin(step: number) {
  const next = reader.margin + step;
  if (next < margins.minimum || next > margins.maximum) {
    return;
  }
  reader.margin = next;
  setting("margin", next);
}

export function changeSpacing(step: number) {
  const next = reader.spacing + step;
  if (next < spacings.minimum || next > spacings.maximum) {
    return;
  }
  reader.spacing = next;
  setting("spacing", next);
}

export function toggleDark() {
  reader.dark = !reader.dark;
  setting("dark", reader.dark ? 1 : 0);
}

export function toggleImages() {
  reader.images = !reader.images;
  setting("images", reader.images ? 1 : 0);
}

export function select(anchorAt: number, caret: number) {
  const target = notePage();
  if (target === undefined) {
    return;
  }
  const start = target.start + Math.min(anchorAt, caret);
  const end = target.start + Math.max(anchorAt, caret);
  if (end <= start) {
    return;
  }
  reader.selectStart = start;
  reader.selectEnd = end;
  reader.active = -1;
  for (let index = 0; index < reader.notes.length; index++) {
    if (reader.notes[index].start === start && reader.notes[index].end === end) {
      reader.active = index;
    }
  }
  changed();
}

export function hasTarget(): boolean {
  return reader.active >= 0 || reader.selectEnd > reader.selectStart;
}

function ensureNote(): Note | undefined {
  if (reader.active >= 0) {
    return reader.notes[reader.active];
  }
  if (reader.selectEnd <= reader.selectStart) {
    return undefined;
  }
  reader.notes.push({
    start: reader.selectStart,
    end: reader.selectEnd,
    highlight: false,
    note: ""
  });
  reader.active = reader.notes.length - 1;
  return reader.notes[reader.active];
}

export function setHighlight(on: boolean) {
  const note = ensureNote();
  if (note === undefined) {
    return;
  }
  note.highlight = on;
  saveNotes();
  changed();
}

export function setNote(value: string) {
  const note = ensureNote();
  if (note === undefined) {
    return;
  }
  note.note = value;
  saveNotes();
  changed();
}

export function chooseExisting(index: number) {
  reader.active = index;
  reader.selectStart = 0;
  reader.selectEnd = 0;
  changed();
}

export function activeNote(): Note | undefined {
  return reader.active >= 0 ? reader.notes[reader.active] : undefined;
}

export function pageNotes(target: Page): Note[] {
  loadNotes(target.chapter);
  const result: Note[] = [];
  for (let index = 0; index < reader.notes.length; index++) {
    const note = reader.notes[index];
    if (note.start < target.end && note.end > target.start) {
      result.push(note);
    }
  }
  return result;
}

export function noteIndex(note: Note): number {
  for (let index = 0; index < reader.notes.length; index++) {
    if (reader.notes[index] === note) {
      return index;
    }
  }
  return -1;
}

export function swipeStart(x: number, y: number) {
  reader.swiping = true;
  reader.swipeX = x;
  reader.swipeY = y;
}

export function swipeEnd(x: number, y: number) {
  if (!reader.swiping) {
    return;
  }
  reader.swiping = false;
  const dx = x - reader.swipeX;
  const dy = y - reader.swipeY;
  if (Math.abs(dx) >= 48 && Math.abs(dx) > 1.5 * Math.abs(dy)) {
    turn(reader.index + (dx < 0 ? 1 : -1));
  }
}

export function swipeCancel() {
  reader.swiping = false;
}

function fitPage(): boolean {
  if (reader.panel !== "" || reader.pages.length === 0 || page().picture) {
    return false;
  }
  const text = bounds("library-page-text");
  const area = bounds("library-page");
  if (text === undefined || area === undefined) {
    return false;
  }
  if (
    text.y + text.height <= area.y + area.height - pagePadding + 1 ||
    reader.safety > 1.5
  ) {
    return false;
  }
  reader.safety = Math.round(reader.safety * 103) / 100;
  return true;
}

export function libraryFrame(time: number): boolean {
  if (owner.value && owner.value !== reader.scope && owner.value === accountKey()) {
    load();
    return true;
  }
  if (readMeasurements()) {
    return true;
  }
  if (!reading.value) {
    return false;
  }
  if (reader.opening) {
    if (reader.openStart < 0) {
      reader.openStart = time;
    }
    reader.progress = (time - reader.openStart) / openingTime;
    if (reader.progress >= 1) {
      reader.opening = false;
      focus("library-reader-keys");
    }
    return true;
  }
  return fitPage();
}

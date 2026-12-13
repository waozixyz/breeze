// Original Breeze English edition, based on J. H. McDonald's 1996 public-domain
// translation and checked against James Legge (1891) and the Wang Bi text.
import type { Resource } from "ziran";
import text from "./tao-te-ching.txt";
import art1 from "./art/chapter-1.webp";
import art2 from "./art/chapter-2.webp";
import art3 from "./art/chapter-3.webp";
import art4 from "./art/chapter-4.webp";
import art5 from "./art/chapter-5.webp";
import art6 from "./art/chapter-6.webp";
import art7 from "./art/chapter-7.webp";
import art8 from "./art/chapter-8.webp";
import art9 from "./art/chapter-9.webp";
import art10 from "./art/chapter-10.webp";
import art11 from "./art/chapter-11.webp";
import art12 from "./art/chapter-12.webp";
import art13 from "./art/chapter-13.webp";
import art14 from "./art/chapter-14.webp";
import art15 from "./art/chapter-15.webp";
import art16 from "./art/chapter-16.webp";
import art17 from "./art/chapter-17.webp";
import art18 from "./art/chapter-18.webp";
import art19 from "./art/chapter-19.webp";
import art20 from "./art/chapter-20.webp";
import art21 from "./art/chapter-21.webp";
import art22 from "./art/chapter-22.webp";
import art23 from "./art/chapter-23.webp";
import art24 from "./art/chapter-24.webp";
import art25 from "./art/chapter-25.webp";
import art26 from "./art/chapter-26.webp";
import art27 from "./art/chapter-27.webp";
import art28 from "./art/chapter-28.webp";
import art29 from "./art/chapter-29.webp";
import art30 from "./art/chapter-30.webp";
import art31 from "./art/chapter-31.webp";
import art32 from "./art/chapter-32.webp";
import art33 from "./art/chapter-33.webp";
import art34 from "./art/chapter-34.webp";
import art35 from "./art/chapter-35.webp";
import art36 from "./art/chapter-36.webp";
import art37 from "./art/chapter-37.webp";
import art38 from "./art/chapter-38.webp";
import art39 from "./art/chapter-39.webp";
import art40 from "./art/chapter-40.webp";
import art41 from "./art/chapter-41.webp";
import art42 from "./art/chapter-42.webp";
import art43 from "./art/chapter-43.webp";
import art44 from "./art/chapter-44.webp";
import art45 from "./art/chapter-45.webp";
import art46 from "./art/chapter-46.webp";
import art47 from "./art/chapter-47.webp";
import art48 from "./art/chapter-48.webp";
import art49 from "./art/chapter-49.webp";
import art50 from "./art/chapter-50.webp";
import art51 from "./art/chapter-51.webp";
import art52 from "./art/chapter-52.webp";
import art53 from "./art/chapter-53.webp";
import art54 from "./art/chapter-54.webp";
import art55 from "./art/chapter-55.webp";
import art56 from "./art/chapter-56.webp";
import art57 from "./art/chapter-57.webp";
import art58 from "./art/chapter-58.webp";
import art59 from "./art/chapter-59.webp";
import art60 from "./art/chapter-60.webp";
import art61 from "./art/chapter-61.webp";
import art62 from "./art/chapter-62.webp";
import art63 from "./art/chapter-63.webp";
import art64 from "./art/chapter-64.webp";
import art65 from "./art/chapter-65.webp";
import art66 from "./art/chapter-66.webp";
import art67 from "./art/chapter-67.webp";
import art68 from "./art/chapter-68.webp";
import art69 from "./art/chapter-69.webp";
import art70 from "./art/chapter-70.webp";
import art71 from "./art/chapter-71.webp";
import art72 from "./art/chapter-72.webp";
import art73 from "./art/chapter-73.webp";
import art74 from "./art/chapter-74.webp";
import art75 from "./art/chapter-75.webp";
import art76 from "./art/chapter-76.webp";
import art77 from "./art/chapter-77.webp";
import art78 from "./art/chapter-78.webp";
import art79 from "./art/chapter-79.webp";
import art80 from "./art/chapter-80.webp";
import art81 from "./art/chapter-81.webp";

export const artwork: Resource[] = [
  art1,
  art2,
  art3,
  art4,
  art5,
  art6,
  art7,
  art8,
  art9,
  art10,
  art11,
  art12,
  art13,
  art14,
  art15,
  art16,
  art17,
  art18,
  art19,
  art20,
  art21,
  art22,
  art23,
  art24,
  art25,
  art26,
  art27,
  art28,
  art29,
  art30,
  art31,
  art32,
  art33,
  art34,
  art35,
  art36,
  art37,
  art38,
  art39,
  art40,
  art41,
  art42,
  art43,
  art44,
  art45,
  art46,
  art47,
  art48,
  art49,
  art50,
  art51,
  art52,
  art53,
  art54,
  art55,
  art56,
  art57,
  art58,
  art59,
  art60,
  art61,
  art62,
  art63,
  art64,
  art65,
  art66,
  art67,
  art68,
  art69,
  art70,
  art71,
  art72,
  art73,
  art74,
  art75,
  art76,
  art77,
  art78,
  art79,
  art80,
  art81
];

export const bookTitle = "Tao Te Ching";
export const bookAuthor = "Lao Tzu";

export const sampleSize = 32;
export const sampleRepeat = 8;

export interface Chapter {
  title: string;
  body: string;
  lines: string[];
  starts: number[];
}

export interface Page {
  chapter: number;
  start: number;
  end: number;
  picture: boolean;
}

export interface Note {
  start: number;
  end: number;
  highlight: boolean;
  note: string;
}

export interface Metrics {
  space: number;
  words: number[][][];
  titles: number[][];
}

export interface Layout {
  size: number;
  spacing: number;
  width: number;
  height: number;
  images: boolean;
  safety: number;
}

export const headingGap = 16;
export const pictureGap = 24;

function withoutTrailingBreaks(value: string): string {
  let end = value.length;
  while (end > 0 && value.charAt(end - 1) === "\n") {
    end--;
  }
  return value.slice(0, end);
}

function readChapters(): Chapter[] {
  const result: Chapter[] = [];
  const parts = withoutTrailingBreaks(text).split("\n***\n");
  for (let index = 0; index < parts.length; index++) {
    const part = parts[index];
    const split = part.indexOf("\n");
    const body = withoutTrailingBreaks(part.slice(split + 1));
    const lines = body.split("\n");
    const starts: number[] = [];
    let at = 0;
    for (let line = 0; line < lines.length; line++) {
      starts.push(at);
      at += lines[line].length + 1;
    }
    result.push({
      title: part.slice(0, split),
      body: body,
      lines: lines,
      starts: starts
    });
  }
  return result;
}

export const chapters = readChapters();

function readGlyphs(): string[] {
  const seen: boolean[] = [];
  const result: string[] = [];
  for (let index = 0; index < text.length; index++) {
    const code = text.charCodeAt(index);
    if (code === 10) {
      continue;
    }
    while (seen.length <= code) {
      seen.push(false);
    }
    if (!seen[code]) {
      seen[code] = true;
      result.push(text.charAt(index));
    }
  }
  return result;
}

export const glyphs = readGlyphs();

function advance(word: string, widths: number[], fallback: number): number {
  let total = 0;
  for (let index = 0; index < word.length; index++) {
    const code = word.charCodeAt(index);
    const width = code < widths.length ? widths[code] : 0;
    total += width > 0 ? width : fallback;
  }
  return total;
}

function wordAdvances(line: string, widths: number[], fallback: number): number[] {
  const result: number[] = [];
  const words = line.split(" ");
  for (let index = 0; index < words.length; index++) {
    if (words[index].length > 0) {
      result.push(advance(words[index], widths, fallback));
    }
  }
  return result;
}

export function measureBook(widths: number[]): Metrics {
  let sum = 0;
  let count = 0;
  for (let index = 0; index < widths.length; index++) {
    if (widths[index] > 0) {
      sum += widths[index];
      count++;
    }
  }
  const fallback = count > 0 ? sum / count : sampleSize * 0.6;
  const words: number[][][] = [];
  const titles: number[][] = [];
  for (let chapter = 0; chapter < chapters.length; chapter++) {
    const lines: number[][] = [];
    for (let line = 0; line < chapters[chapter].lines.length; line++) {
      lines.push(wordAdvances(chapters[chapter].lines[line], widths, fallback));
    }
    words.push(lines);
    titles.push(wordAdvances(chapters[chapter].title, widths, fallback));
  }
  return { space: advance(" ", widths, fallback), words: words, titles: titles };
}

export function wrappedLines(words: number[], space: number, limit: number): number {
  if (words.length === 0) {
    return 1;
  }
  let lines = 1;
  let filled = 0;
  for (let index = 0; index < words.length; index++) {
    let word = words[index];
    if (filled > 0 && filled + space + word <= limit) {
      filled += space + word;
      continue;
    }
    if (filled > 0) {
      lines++;
    }
    while (word > limit && limit > 0) {
      word -= limit;
      lines++;
    }
    filled = word;
  }
  return lines;
}

function sampleLimit(width: number, size: number, safety: number): number {
  return (width * sampleSize) / (size * safety);
}

export function lineHeight(size: number, spacing: number): number {
  return size + spacing;
}

const headingWeight = 1.08;

export function headingLines(
  metrics: Metrics,
  chapter: number,
  layout: Layout,
  size: number
): number {
  return wrappedLines(
    metrics.titles[chapter],
    metrics.space,
    sampleLimit(layout.width, size, layout.safety * headingWeight)
  );
}

export function headingHeight(
  metrics: Metrics,
  chapter: number,
  layout: Layout
): number {
  const lines = headingLines(metrics, chapter, layout, layout.size);
  return lines * lineHeight(layout.size, layout.spacing) + headingGap;
}

export function paginate(metrics: Metrics, layout: Layout): Page[] {
  const pages: Page[] = [];
  const line = lineHeight(layout.size, layout.spacing);
  const limit = sampleLimit(layout.width, layout.size, layout.safety);
  for (let chapter = 0; chapter < chapters.length; chapter++) {
    const book = chapters[chapter];
    if (layout.images) {
      pages.push({ chapter: chapter, start: 0, end: 0, picture: true });
    }
    const room = layout.height - headingHeight(metrics, chapter, layout);
    const capacity = Math.max(1, Math.floor(room / line));
    let start = -1;
    let end = 0;
    let used = 0;
    for (let index = 0; index < book.lines.length; index++) {
      const blank = book.lines[index].length === 0;
      if (start < 0) {
        if (blank) {
          continue;
        }
        start = book.starts[index];
        used = 0;
      }
      const need = blank
        ? 1
        : wrappedLines(metrics.words[chapter][index], metrics.space, limit);
      if (used > 0 && used + need > capacity) {
        pages.push({ chapter: chapter, start: start, end: end, picture: false });
        if (blank) {
          start = -1;
          continue;
        }
        start = book.starts[index];
        used = 0;
      }
      used += need;
      if (!blank) {
        end = book.starts[index] + book.lines[index].length;
      }
    }
    if (start >= 0) {
      pages.push({ chapter: chapter, start: start, end: end, picture: false });
    }
  }
  return pages;
}

export function pageFor(
  pages: Page[],
  chapter: number,
  offset: number,
  picture: boolean
): number {
  let found = -1;
  for (let index = 0; index < pages.length; index++) {
    const page = pages[index];
    if (page.chapter > chapter) {
      break;
    }
    if (page.chapter < chapter) {
      continue;
    }
    if (page.picture) {
      if (picture) {
        return index;
      }
      continue;
    }
    if (found < 0 || page.start <= offset) {
      found = index;
    }
  }
  return found < 0 ? 0 : found;
}

export function overlaps(page: Page, note: Note): boolean {
  return !page.picture && note.start < page.end && note.end > page.start;
}

function readNumber(value: string, from: number, stop: string): number[] {
  const end = value.indexOf(stop, from);
  if (end < 0) {
    return [-1, value.length];
  }
  const digits = value.slice(from, end);
  if (digits.length === 0 || digits.length > 7) {
    return [-1, end + 1];
  }
  let number = 0;
  for (let index = 0; index < digits.length; index++) {
    const code = digits.charCodeAt(index);
    if (code < 48 || code > 57) {
      return [-1, end + 1];
    }
    number = number * 10 + code - 48;
  }
  return [number, end + 1];
}

export function decodeNotes(value: string): Note[] {
  const notes: Note[] = [];
  let at = 0;
  while (at < value.length) {
    const start = readNumber(value, at, " ");
    const end = readNumber(value, start[1], " ");
    const highlight = readNumber(value, end[1], " ");
    const length = readNumber(value, highlight[1], "\n");
    at = length[1];
    if (
      start[0] < 0 ||
      end[0] <= start[0] ||
      highlight[0] < 0 ||
      highlight[0] > 1 ||
      length[0] < 0 ||
      at + length[0] > value.length
    ) {
      return [];
    }
    notes.push({
      start: start[0],
      end: end[0],
      highlight: highlight[0] === 1,
      note: value.slice(at, at + length[0])
    });
    at += length[0];
  }
  return notes;
}

export function encodeNotes(notes: Note[]): string {
  let value = "";
  for (let index = 0; index < notes.length; index++) {
    const note = notes[index];
    if (!note.highlight && note.note.length === 0) {
      continue;
    }
    value +=
      note.start +
      " " +
      note.end +
      " " +
      (note.highlight ? 1 : 0) +
      " " +
      note.note.length +
      "\n" +
      note.note;
  }
  return value;
}

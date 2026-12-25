// Private-display fixture: production shell, an isolated local guest and the
// retired Library reader mounted by the fixture itself. Production Apps, More
// apps and saved pins stay without Library; run this only through
// tests/library-reader.py under a private display.
import { bounds, print, signal } from "ziran";
import { documents } from "ziran/storage/documents";
import { App } from "../app";
import { Library } from "../src/library/view";
import { reader, reading, revision } from "../src/library/reader";
import { owner, page } from "../src/navigation/launcher-state";
import { tab } from "../src/shell/state";
import "./library-reader.test.css";

if (documents("breeze").read("isolated-library").text !== "1") {
  throw "Run tests/library-reader.py";
}

const shown = signal(false);

const ids = [
  "fixture-library",
  "library-book-0",
  "library-reader",
  "library-page",
  "library-tool-contents"
];

let last = "";

function observe(): boolean {
  const visible: Record<string, { x: number; y: number; width: number; height: number }> = {};
  for (const id of ids) {
    const box = bounds(id);
    if (box && box.width > 0 && box.height > 0) {
      visible[id] = { x: box.x, y: box.y, width: box.width, height: box.height };
    }
  }
  const current = JSON.stringify({
    owner: owner.value,
    reading: reading.value,
    opening: reader.opening,
    panel: reader.panel,
    index: reader.index,
    chapter: reader.chapter,
    offset: reader.offset,
    pages: reader.pages.length,
    tab: tab.value,
    page: page.value,
    revision: revision.value,
    visible
  });
  if (current !== last) {
    print("BREEZE_STATE " + current);
    last = current;
  }
  return false;
}

export default (
  <window title="Breeze isolated Library reader" w={1024} h={800}>
    <main onFrame={observe}>
      <App />
      {shown.value ? (
        <div style="position:fixed;inset:0;z-index:20000;background:#f3ede0;display:flex;flex-direction:column">
          <Library locale={0} />
        </div>
      ) : undefined}
      <div style="position:fixed;top:0;left:0;z-index:30000;display:flex">
        <button
          id="fixture-library"
          onClick={() => {
            shown.value = true;
            return true;
          }}
        >
          Library
        </button>
      </div>
    </main>
  </window>
);

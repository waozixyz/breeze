import { bounds, signal, viewport } from "ziran";
import type { KeyEvent, PointerEvent, Resource } from "ziran";
import { Button, IconButton } from "ziran/mui/material";
import { dragGesture } from "ziran/ui/drag";
import type { DragPoint } from "ziran/ui/drag";
import { Popover } from "ziran/ui/popover";
import { ProfilePicture, profilePicture } from "waozi/entity/profile";
import { artwork, companionIcons } from "../apps/artwork";
import lists from "./lists/tile.png";
import radio from "./radio/tile.png";
import library from "./library/tile.png";
import { Apps } from "../apps/launcher";
import type { AppEntry } from "../apps/catalog";
import { appIcon } from "./bottom-nav";
import {
  editing,
  grid,
  installed,
  movePin,
  openPage,
  owner,
  pins,
  search,
  title,
  updateLayout,
  word
} from "./launcher-state";
import "./launcher.css";

const icons: Record<string, Resource> = { ...companionIcons, lists, library, radio };

// The pin order shown while a card is carried. Dropping makes it the layout.
const carried = signal<string[] | undefined>(undefined);
const face = signal({ width: 0, height: 0 });
let grabX = 0,
  grabY = 0;
// Frame time of the current press, and whether it already began editing.
let pressedAt = -1;
let touch = false;

function over(id: string, point: DragPoint, margin = 0): boolean {
  const box = bounds(id);
  return (
    box !== undefined &&
    point.x >= box.x - margin &&
    point.x < box.x + box.width + margin &&
    point.y >= box.y - margin &&
    point.y < box.y + box.height + margin
  );
}

// A carried card takes the place of the pinned card under the pointer. Over
// the other apps it leaves the pins; over the pinned group it joins them.
function arrange(id: string, point: DragPoint): void {
  if (search.value.trim()) {
    return;
  }
  const order = carried.value ?? pins.value;
  // Divide the 10 px gutter between adjacent drop targets.
  for (const target of order) {
    if (target !== id && over("breeze-open-card-" + target, point, 5)) {
      const next = order.filter((entry) => entry !== id);
      next.splice(order.indexOf(target), 0, id);
      carried.value = next;
      return;
    }
  }
  if (over("breeze-open-card-" + id, point, 5)) {
    return;
  }
  const pinned = order.includes(id);
  if (pinned && over("breeze-group-catalog", point)) {
    carried.value = order.filter((entry) => entry !== id);
  } else if (!pinned && over("breeze-group-pinned", point)) {
    carried.value = [...order, id];
  }
}

const drag = dragGesture({
  tap: (id) => {
    if (!editing.value) {
      openPage(id);
    }
  },
  move: arrange,
  drop: (id, point) => {
    arrange(id, point);
    const next = carried.value;
    carried.value = undefined;
    if (next !== undefined) {
      updateLayout(next, grid.value);
    }
  },
  edge: () => {
    const bar = bounds("breeze-bottom-nav");
    return bar && bar.y === 0
      ? { top: bar.height, bottom: viewport().height }
      : { top: 0, bottom: bar?.y ?? viewport().height };
  }
});

function release(): void {
  drag.cancel();
  carried.value = undefined;
}

export function leaveEditing(): boolean {
  if (!editing.value) {
    return false;
  }
  release();
  editing.value = false;
  return true;
}

function press(id: string, event: PointerEvent): void {
  const box = bounds("breeze-open-card-" + id);
  if (!box) {
    return;
  }
  grabX = event.clientX - box.x;
  grabY = event.clientY - box.y;
  face.value = { width: box.width, height: box.height };
  carried.value = undefined;
  pressedAt = -1;
  touch = event.pointerType === "touch";
  drag.start(id, event);
}

// The gesture distinguishes a touch hold from scrolling. Mouse and pen also
// support entering edit mode without first moving the card.
function frame(time: number): boolean {
  if (drag.active.value === "") {
    return false;
  }
  if (pressedAt < 0) {
    pressedAt = time;
  }
  let changed = drag.frame(time);
  if (
    !editing.value &&
    owner.value !== "" &&
    (drag.moving.value || (!touch && time - pressedAt >= 500))
  ) {
    editing.value = true;
    changed = true;
  }
  return changed;
}

function key(id: string, event: KeyEvent): boolean {
  if (event.key === "F2" || event.key === "ContextMenu") {
    if (!leaveEditing() && owner.value !== "") {
      editing.value = true;
    }
    return true;
  }
  if (!editing.value || search.value.trim() || !pins.value.includes(id)) {
    return false;
  }
  if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
    movePin(id, -1);
    return true;
  }
  if (event.key === "ArrowRight" || event.key === "ArrowDown") {
    movePin(id, 1);
    return true;
  }
  return false;
}

export function Launcher(props: { locale: number }) {
  const locale = props.locale;
  const text = (key: string) => word(locale, key);
  const width = Math.max(1, Math.min(840, viewport().width - 32));
  const edit = editing.value;
  const picture = profilePicture("entity");
  const moving = drag.moving.value ? drag.active.value : "";
  const order = carried.value ?? pins.value;
  const size = grid.value ? 52 : 44;
  return (
    <Apps
      prefix="breeze-"
      items={installed.map((id) => ({ id, name: title(locale, id) }))}
      labels={{
        title: text("launcher_title"),
        find: text("search"),
        clear: text("clear_search"),
        list: text("list_view"),
        grid: text("grid_view"),
        pinned: text("favorites"),
        more: text("more"),
        empty: text("no_results")
      }}
      heading={edit ? text("launcher_edit_apps") : undefined}
      width={width}
      columns={width >= 510 ? 3 : width < 275 ? 1 : 2}
      grid={grid.value}
      changeLayout={edit ? undefined : (tiles) => updateLayout(pins.value, tiles)}
      query={search.value}
      search={(value) => {
        search.value = value;
      }}
      pins={order}
      open={(id) => openPage(id)}
      icon={(id) => artwork(icons[id], size)}
      gesture={(item: AppEntry) => ({
        onPointerDown: (event: PointerEvent) => press(item.id, event),
        onPointerMove: drag.move,
        onPointerUp: drag.release,
        onPointerCancel: release,
        onClick: (event) => drag.click(item.id, event),
        onKeyDown: (event: KeyEvent) => key(item.id, event)
      })}
      cellState={(item: AppEntry) =>
        (edit ? " breeze-card-editing" : "") +
        (item.id === moving ? " breeze-card-carried" : "")
      }
      end={
        edit ? (
          <Button id="breeze-edit-done" onClick={leaveEditing}>
            {text("done_button")}
          </Button>
        ) : (
          <IconButton
            id="breeze-account"
            className="breeze-account"
            title={title(locale, "account")}
            aria-label={title(locale, "account")}
            onClick={() => openPage("account")}
          >
            {picture ? (
              <ProfilePicture
                choice={() => picture}
                label={() => ""}
                size={32}
                avatar
              />
            ) : (
              appIcon("account", 24)
            )}
          </IconButton>
        )
      }
      footer={
        <div>
          <div when={drag.active.value !== ""} onFrame={frame} />
          <Popover
            id="breeze-carried-card"
            open={() => moving !== ""}
            position={() => ({
              x: Math.max(
                0,
                Math.min(
                  drag.point.value.x - grabX,
                  viewport().width - face.value.width
                )
              ),
              y: Math.max(
                0,
                Math.min(
                  drag.point.value.y - grabY,
                  viewport().height - face.value.height
                )
              )
            })}
            width={() => face.value.width}
            onClose={release}
            className="breeze-carried-face"
          >
            <div
              className={
                grid.value ? "breeze-carried breeze-carried-grid" : "breeze-carried"
              }
              style={"height:" + face.value.height + "px"}
              aria-hidden={true}
            >
              {moving === "" ? undefined : artwork(icons[moving], size)}
              <span className="mui-button apps-name">
                {moving === "" ? "" : title(locale, moving)}
              </span>
            </div>
          </Popover>
        </div>
      }
      actions={(item, pinned) => {
        if (!edit) {
          return <span when={false} />;
        }
        const id = item.id;
        const toggle = text(pinned ? "unpin" : "pin");
        return (
          <IconButton
            className={pinned ? "breeze-pin breeze-pin-remove" : "breeze-pin"}
            id={"breeze-pin-" + id}
            aria-label={toggle + " " + item.name}
            title={toggle}
            onClick={() =>
              updateLayout(
                pinned
                  ? pins.value.filter((entry) => entry !== id)
                  : [...pins.value, id],
                grid.value
              )
            }
          >
            <svg viewBox="0 0 24 24" width={16} height={16} aria-hidden={true}>
              <path
                d={pinned ? "M6 12H18" : "M6 12H18M12 6V18"}
                fill="none"
                stroke="currentColor"
                stroke-width={2.6}
                stroke-linecap="round"
              />
            </svg>
          </IconButton>
        );
      }}
    />
  );
}

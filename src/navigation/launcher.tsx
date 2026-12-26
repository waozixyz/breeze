import { bounds, focus, signal, viewport, type Element } from "ziran";
import type { KeyEvent, PointerEvent, Resource } from "ziran";
import { Button, IconButton } from "ziran/mui/material";
import { dragGesture } from "ziran/ui/drag";
import type { DragPoint } from "ziran/ui/drag";
import { Popover } from "ziran/ui/popover";
import { AccountButton } from "./account-button";
import {
  accountOwner,
  accountUsername,
  ProfilePicture,
  profilePicture,
  signedInAccount
} from "waozi/entity/profile";
import { artwork, companionIcons } from "waozi/apps/artwork";
import { Icon } from "ziran/icons/icon";
import lists from "../lists/tile.png";
import radio from "../radio/tile.png";
import routines from "./routines.png";
import more from "./more.png";
import { Apps } from "waozi/apps/launcher";
import type { AppEntry } from "waozi/apps/catalog";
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

const icons: Record<string, Resource> = {
  ...companionIcons,
  routines,
  more,
  lists,
  radio
};

// The guests tile reuses an existing atlas icon; no new artwork.
const GUEST_ICON_ID = 96;
function tileIcon(id: string, size: number): Element {
  if (icons[id] !== undefined) return artwork(icons[id], size);
  const mark = Math.round(size * 0.6);
  return (
    <span
      aria-hidden={true}
      className="breeze-symbol-tile"
      style={
        "width:" +
        size +
        "px;height:" +
        size +
        "px;border-radius:" +
        Math.round(size * 0.27) +
        "px"
      }
    >
      {id !== "guests" ? (
        appIcon(id, mark)
      ) : (
        <Icon id={() => GUEST_ICON_ID} size={mark} />
      )}
    </span>
  );
}

// The pin order shown while a card is carried. Dropping makes it the layout.
const carried = signal<string[] | undefined>(undefined);
const face = signal({ width: 0, height: 0 });
let touch = false;
let dragOwner = "";
let grabX = 0,
  grabY = 0;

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

function canArrange(): boolean {
  return !!dragOwner && dragOwner === owner.value && !search.value.trim();
}

// A carried card takes the place of the pinned card under the pointer. Over
// the other apps it leaves the pins; over the pinned group it joins them.
function arrange(id: string, point: DragPoint): void {
  if (!canArrange()) {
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
  // dragGesture has already delivered the final pointer position to move.
  drop: (_id, point) => {
    const next = carried.value;
    carried.value = undefined;
    if (
      next &&
      canArrange() &&
      next.join() !== pins.value.join() &&
      (over("breeze-group-pinned", point, 5) || over("breeze-group-catalog", point, 5))
    ) {
      updateLayout(next, grid.value);
    }
  },
  edge: () => {
    const bar = bounds("breeze-bottom-nav");
    return { top: 0, bottom: bar?.y ?? viewport().height };
  }
});

function release(): void {
  drag.cancel();
  carried.value = undefined;
}

const menu = signal({ id: "", x: 0, y: 0 });
let focusMenu = false;

function dismissMenu() {
  focusMenu = false;
  menu.value = { id: "", x: 0, y: 0 };
}

function showMenu(id: string, event?: PointerEvent): boolean {
  if (event?.pointerType === "touch") return true;
  release();
  const box = bounds("breeze-open-" + id);
  const point = event && event.button === 2 ? event : undefined;
  menu.value = {
    id,
    x: point?.clientX ?? (box?.x ?? 0) + 12,
    y: point?.clientY ?? (box?.y ?? 0) + (box?.height ?? 0)
  };
  focusMenu = true;
  return true;
}

function togglePin(id: string) {
  const order = pins.value;
  updateLayout(
    order.includes(id) ? order.filter((item) => item !== id) : [...order, id],
    grid.value
  );
}

function AppMenu(props: { locale: number }) {
  const { id, x, y } = menu.value;
  const width = Math.min(224, viewport().width - 16);
  const items = owner.value
    ? [
        "open",
        pins.value.includes(id) ? "unpin" : "pin",
        editing.value ? "done_button" : "launcher_edit_apps"
      ]
    : ["open"];
  function choose(action: string) {
    dismissMenu();
    if (action === "open") openPage(id);
    else if (action === "pin" || action === "unpin") togglePin(id);
    else editing.value = !editing.value;
  }
  return (
    <Popover
      id="breeze-app-menu"
      open={() => id !== ""}
      width={width}
      position={() => ({
        x: Math.max(8, Math.min(x, viewport().width - width - 8)),
        y: Math.max(8, Math.min(y, viewport().height - items.length * 44 - 20))
      })}
      className="breeze-app-menu"
      onClose={dismissMenu}
    >
      <div
        role="menu"
        aria-label={id ? title(props.locale, id) : ""}
        onFrame={() => {
          if (!focusMenu || !id) return false;
          focusMenu = false;
          focus("breeze-menu-open");
          return true;
        }}
      >
        {items.map((action, index) => (
          <button
            key={action}
            id={"breeze-menu-" + action}
            className="mui-text"
            role="menuitem"
            onClick={() => choose(action)}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                dismissMenu();
                focus("breeze-open-" + id);
                return true;
              }
              if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return false;
              const next =
                (index + (event.key === "ArrowDown" ? 1 : -1) + items.length) %
                items.length;
              focus("breeze-menu-" + items[next]);
              return true;
            }}
          >
            {word(props.locale, action)}
          </button>
        ))}
      </div>
    </Popover>
  );
}

export function leaveEditing(): boolean {
  if (menu.value.id) {
    dismissMenu();
    return true;
  }
  if (!editing.value) {
    return false;
  }
  release();
  editing.value = false;
  return true;
}

function press(id: string, event: PointerEvent): void {
  if (event.button !== 0) return;
  const box = bounds("breeze-open-card-" + id);
  if (!box) {
    return;
  }
  touch = event.pointerType === "touch";
  dragOwner = owner.value;
  grabX = event.clientX - box.x;
  grabY = event.clientY - box.y;
  face.value = { width: box.width, height: box.height };
  carried.value = undefined;
  drag.start(id, event);
}

function frame(time: number): boolean {
  if (drag.active.value === "") {
    return false;
  }
  if (dragOwner !== owner.value) {
    release();
    return true;
  }
  let changed = drag.frame(time);
  // Only a deliberate touch hold enters edit mode. Mouse drags stand alone.
  if (touch && !editing.value && canArrange() && drag.moving.value) {
    editing.value = true;
    changed = true;
  }
  return changed;
}

function key(id: string, event: KeyEvent): boolean {
  if (event.key === "ContextMenu" || (event.shiftKey && event.key === "F10"))
    return showMenu(id);
  if (event.key === "F2") {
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

// The Apps header can stay mounted while Entity changes accounts or learns a
// username. Read the name and avatar together in the header's live child.
function launcherAccount(locale: number, width: number) {
  const account = signedInAccount.value;
  const picture = profilePicture("entity");
  return (
    <AccountButton
      signedIn={account !== "" && account === accountOwner.value}
      username={accountUsername.value}
      fallback={title(locale, "account")}
      maxWidth={Math.floor(width * 0.55)}
      color="currentColor"
      onPress={() => openPage("account")}
      avatar={picture ? (
        <ProfilePicture choice={() => picture} label={() => ""} size={24} avatar />
      ) : undefined}
    />
  );
}

export function Launcher(props: { locale: number }) {
  const locale = props.locale;
  const text = (key: string) => word(locale, key);
  const width = Math.max(1, Math.min(840, viewport().width - 32));
  const edit = editing.value;
  const moving = drag.moving.value && canArrange() ? drag.active.value : "";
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
        more: text("launcher_title"),
        empty: text("no_results")
      }}
      heading={edit ? text("launcher_edit_apps") : undefined}
      width={width}
      columns={width >= 510 ? 3 : width < 275 ? 1 : 2}
      grid={grid.value}
      toolbar={
        !edit && owner.value ? (
          <IconButton
            id="breeze-edit-apps"
            className="apps-icon"
            title={text("launcher_edit_apps")}
            aria-label={text("launcher_edit_apps")}
            onClick={() => {
              editing.value = true;
            }}
          >
            <svg viewBox="0 0 24 24" width={22} height={22} aria-hidden={true}>
              <path
                d="M4 16L16 4Q17.5 2.5 19 4L20 5Q21.5 6.5 20 8L8 20L3 21ZM14 6L18 10"
                fill="none"
                stroke="currentColor"
                stroke-width={2}
                stroke-linejoin="round"
              />
            </svg>
          </IconButton>
        ) : undefined
      }
      changeLayout={edit ? undefined : (tiles) => updateLayout(pins.value, tiles)}
      query={search.value}
      search={(value) => {
        search.value = value;
      }}
      pins={order}
      open={(id) => openPage(id)}
      icon={(id) => tileIcon(id, size)}
      gesture={(item: AppEntry) => ({
        pointerYields: () => touch && !drag.moving.value,
        onPointerDown: (event: PointerEvent) => press(item.id, event),
        onContextMenu: (event: PointerEvent) => showMenu(item.id, event),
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
          <Button
            id="breeze-edit-done"
            variant="contained"
            className="breeze-edit-done"
            onClick={leaveEditing}
          >
            {text("done_button")}
          </Button>
        ) : (
          <div style="flex-shrink:0">{() => launcherAccount(locale, width)}</div>
        )
      }
      footer={
        <div>
          {menu.value.id ? <AppMenu locale={locale} /> : undefined}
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
              style={"height:" + (face.value.height - 2) + "px"}
              aria-hidden={true}
            >
              {moving === "" ? undefined : tileIcon(moving, size)}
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
            onClick={() => togglePin(id)}
          >
            <span className="breeze-pin-mark" aria-hidden={true}>
              <svg viewBox="0 0 24 24" width={20} height={20}>
                <path
                  d="M14 3L21 10L19 11L17 11L13 16L13 19L5 11L8 11L13 7L13 5ZM9 15L3 21"
                  fill={pinned ? "currentColor" : "none"}
                  stroke="currentColor"
                  stroke-width={1.9}
                  stroke-linecap="round"
                  stroke-linejoin="round"
                />
              </svg>
            </span>
          </IconButton>
        );
      }}
    />
  );
}

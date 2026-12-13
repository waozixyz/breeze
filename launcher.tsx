import { bounds, viewport } from "ziran";
import { Button, IconButton } from "ziran/mui/material";
import { dragGesture } from "ziran/ui/drag";
import { ProfilePicture, profilePicture } from "waozi/entity/profile";
import { artwork, companionIcons } from "../apps/artwork";
import type { Resource } from "ziran";
import lists from "./lists/tile.png";
import radio from "./radio/tile.png";
import library from "./library/tile.png";
import { Apps } from "../apps/launcher";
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

const drag = dragGesture({
  tap: () => {},
  move: () => {},
  drop: (id, point) => {
    for (const target of pins.value) {
      const box = bounds("breeze-open-card-" + target);
      if (
        box &&
        point.x >= box.x &&
        point.x < box.x + box.width &&
        point.y >= box.y &&
        point.y < box.y + box.height
      ) {
        movePin(id, pins.value.indexOf(target) - pins.value.indexOf(id));
        return;
      }
    }
  },
  edge: () => {
    const bar = bounds("breeze-bottom-nav");
    return bar && bar.y === 0
      ? { top: bar.height, bottom: viewport().height }
      : { top: 0, bottom: bar?.y ?? viewport().height };
  }
});

export function Launcher(props: { locale: number }) {
  const locale = props.locale;
  const text = (key: string) => word(locale, key);
  const width = Math.max(1, Math.min(840, viewport().width - 32));
  const edit = editing.value;
  const editText = text(edit ? "done_button" : "launcher_edit_apps");
  const picture = profilePicture("breeze");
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
      width={width}
      columns={width >= 510 ? 3 : width < 275 ? 1 : 2}
      grid={grid.value}
      changeLayout={(tiles) => updateLayout(pins.value, tiles)}
      query={search.value}
      search={(value) => {
        search.value = value;
      }}
      pins={pins.value}
      open={(id) => openPage(id)}
      icon={(id) => artwork(icons[id], grid.value ? 52 : 44)}
      header={
        <div className="mui-row breeze-links">
          <Button
            variant="outlined"
            id="breeze-account"
            onClick={() => openPage("account")}
          >
            {picture ? (
              <ProfilePicture
                choice={() => picture}
                label={() => ""}
                size={26}
                avatar
              />
            ) : (
              appIcon("account", 20)
            )}
            <span>{title(locale, "account")}</span>
          </Button>
          <Button
            variant="outlined"
            id="breeze-settings"
            onClick={() => openPage("settings")}
          >
            {appIcon("settings", 20)}
            <span>{title(locale, "settings")}</span>
          </Button>
        </div>
      }
      toolbar={
        <div className="mui-row">
          <IconButton
            className="breeze-edit-action"
            disabled={!owner.value}
            title={editText}
            aria-label={editText}
            aria-pressed={edit}
            onClick={() => {
              drag.cancel();
              editing.value = !edit;
            }}
          >
            <svg viewBox="0 0 24 24" width={22} height={22} aria-hidden={true}>
              <path
                fill="none"
                stroke="currentColor"
                stroke-width={2}
                stroke-linecap="round"
                stroke-linejoin="round"
                d={edit ? "M4 12L10 18L20 6" : "M4 16L17 3L21 7L8 20L3 21ZM14 6L18 10"}
              />
            </svg>
          </IconButton>
        </div>
      }
      actions={(item, pinned) => {
        if (!edit) {
          return <span when={false} />;
        }
        const id = item.id;
        const at = pins.value.indexOf(id);
        const toggle = text(pinned ? "unpin" : "pin");
        return (
          <div className="breeze-edit mui-row" onFrame={(time) => drag.frame(time)}>
            {pinned && !search.value.trim() ? (
              <IconButton
                className="breeze-edit-action"
                title={text("move_app")}
                aria-label={text("move_app") + " " + item.name}
                onPointerDown={(event) => drag.start(id, event)}
                onPointerMove={drag.move}
                onPointerUp={drag.release}
                onPointerCancel={drag.cancel}
                onClick={(event) => drag.click(id, event)}
                onKeyDown={(event) => {
                  if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
                    movePin(id, -1);
                    return true;
                  }
                  if (event.key === "ArrowRight" || event.key === "ArrowDown") {
                    movePin(id, 1);
                    return true;
                  }
                  return false;
                }}
              >
                <svg viewBox="0 0 24 24" width={22} height={22}>
                  <path
                    d="M8 5H8.1M16 5H16.1M8 12H8.1M16 12H16.1M8 19H8.1M16 19H16.1"
                    stroke="currentColor"
                    stroke-width={4}
                    stroke-linecap="round"
                  />
                </svg>
              </IconButton>
            ) : undefined}
            <IconButton
              className="breeze-edit-action"
              id={"breeze-pin-" + id}
              aria-label={toggle + " " + item.name}
              title={toggle}
              onClick={() =>
                updateLayout(
                  at >= 0
                    ? pins.value.filter((entry) => entry !== id)
                    : [...pins.value, id],
                  grid.value
                )
              }
            >
              {pinned ? "−" : "+"}
            </IconButton>
          </div>
        );
      }}
    />
  );
}

import { native, signal, viewport, type Element, type PointerEvent } from "ziran";
import { Popover } from "ziran/ui/popover";
import { X } from "ziran/icons/lucide-react";
import {
  miniHidden,
  miniExitLabel,
  miniExitOpen,
  miniSize,
  pictureAction,
} from "waozi/practice/embedded";
import { desktopDisplay } from "../profile/display";
import { t } from "../i18n/locale";
import "./mini-player.css";

const playerId = "breeze-mini-player";
const handleId = "breeze-drag-practice";
let detached = false;
const position = signal({ x: 1, y: 1 });
let start: { x: number; y: number; left: number; top: number } | undefined;
let dragged = false;

export function MiniPlayer(props: {
  locale: number;
  expand: () => void;
  children: Element;
}) {
  if (miniHidden.value) {
    return props.children;
  }
  if (!detached && desktopDisplay()) {
    const detach = native("window.detachPopover") as (id: string, handle: string) => boolean;
    detached = detach(playerId, handleId);
  }
  const size = miniSize();
  const action = pictureAction(props.locale);
  const expand = t(props.locale, "breeze_expand_practice");
  const end = miniExitLabel(props.locale);
  const screen = viewport();
  const inset = 12;
  const dx = Math.max(1, screen.width - size - 24);
  const dy = Math.max(1, screen.height - size - 160);
  const left = Math.round(position.value.x * dx);
  // The question and its two answers need more height than a narrow session
  // does; the box grows upward so that it stays clear of the bottom menu.
  const height = miniExitOpen.value ? Math.max(size + 64, 252) : size + 64;
  const top = Math.max(0, Math.round(position.value.y * dy) - (height - size - 64));

  function requestEnd(): boolean {
    start = undefined;
    miniExitOpen.value = true;
    return true;
  }

  function move(event: PointerEvent): boolean {
    if (start === undefined) {
      return false;
    }
    const x = event.clientX - start.x;
    const y = event.clientY - start.y;
    if (!dragged && Math.abs(x) + Math.abs(y) < 5) {
      return false;
    }
    dragged = true;
    if (detached) return true;
    position.value = {
      x: Math.max(0, Math.min(1, (start.left + x) / dx)),
      y: Math.max(0, Math.min(1, (start.top + y) / dy)),
    };
    return true;
  }

  return (
    <Popover
      id={playerId}
      onClose={requestEnd}
      className="breeze-mini"
      open={() => true}
      persistent
      width={size}
      position={() => ({ x: left + inset, y: top + inset })}
    >
      <div className="breeze-mini-content" height={height}>
        <div className="breeze-mini-bar" aria-hidden={true} />
        {props.children}
        {miniExitOpen.value ? undefined : (
          <button
            id={handleId}
            className="breeze-mini-handle"
            style={"height:" + (size + (action ? 16 : 64)) + "px"}
            aria-label={t(props.locale, "breeze_move_practice")}
            onPointerDown={(event) => {
              start = { x: event.clientX, y: event.clientY, left, top };
              dragged = false;
            }}
            onPointerMove={move}
            onPointerCancel={() => {
              start = undefined;
            }}
            onPointerUp={(event) => {
              if (start !== undefined && !move(event)) {
                props.expand();
              }
              start = undefined;
            }}
            onClick={(event) => {
              if (event.detail === 0) {
                props.expand();
              }
              return true;
            }}
          />
        )}
        {action && !miniExitOpen.value ? (
          <button
            id="breeze-practice-action"
            style={"width:" + Math.max(1, size - 12) + "px"}
            className="mui-outlined practice-breath-button breeze-mini-action"
            onClick={action.run}
          >
            {action.label}
          </button>
        ) : undefined}
        <button
          id="breeze-expand-practice"
          className="breeze-mini-expand mui-icon-button"
          title={expand}
          aria-label={expand}
          onClick={props.expand}
        >
          <svg width={22} height={22} viewBox="0 0 24 24" aria-hidden={true}>
            <path
              d="M14 4H20V10M20 4L13 11M10 20H4V14M4 20L11 13"
              fill="none"
              stroke="currentColor"
              stroke-width={2}
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
        </button>
        <button
          id="breeze-hide-practice"
          className="breeze-mini-close"
          title={end}
          aria-label={end}
          onClick={requestEnd}
        >
          <X size={22} />
        </button>
      </div>
    </Popover>
  );
}

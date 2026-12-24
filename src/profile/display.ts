// The display controls of 2.1.62: Android asks the host window, web locks the
// screen orientation and a computer swaps its own window and toggles X11
// fullscreen. Browsers keep their browser-controlled F11, so that switch
// stays desktop-only.

import {
  monitorBounds,
  service,
  setWindowBounds,
  viewport,
  signal,
  type KeyEvent
} from "ziran";
import { design } from "./theme";
import { accountKey, updateDesign } from "../navigation/launcher-state";
import {
  clampOrientation,
  displayKeyDecision,
  orientationSwaps
} from "./display-rules";

const device = service("breeze-device");

export const orientationOn = signal(0);
export const orientationSupported = signal(false);
export const fullscreenOn = signal(false);
export const fullscreenSupported = signal(false);

let host = "";
let applied: { owner: string; orientation: number; fullscreen: boolean } | undefined;
let pending: { owner: string; mode: number; previous: number } | undefined;
let nextProbe = 0;
let attempts = 0;

// The window manager may register the client after the first frame. Never
// cache a missing window as permanent lack of fullscreen support.
export function readDisplay(force = false): void {
  if (!host) {
    host = device("platform") ?? "";
    orientationSupported.value = host === "desktop" || host === "android" || host === "web";
  }
  if (host !== "desktop") return;
  if (!force && (fullscreenSupported.value || attempts >= 12 || Date.now() < nextProbe)) return;
  attempts++;
  nextProbe = Date.now() + 250;
  const state = device("fullscreen?");
  if (state === "0" || state === "1") {
    if (!fullscreenSupported.value) applied = undefined;
    fullscreenSupported.value = true;
    fullscreenOn.value = state === "1";
  }
}

export function desktopDisplay(): boolean {
  return host === "desktop";
}

function orientDesktop(mode: number): boolean {
  const size = viewport();
  if (!orientationSwaps(size.width, size.height, mode)) return true;
  const monitor = monitorBounds();
  if (!monitor) return false;
  const width = Math.min(monitor.width, size.height);
  const height = Math.min(monitor.height, size.width);
  return setWindowBounds(
    monitor.x + Math.floor((monitor.width - width) / 2),
    monitor.y + Math.floor((monitor.height - height) / 2),
    width,
    height
  );
}

function applyOrientation(mode: number, previous: number): boolean {
  pending = undefined;
  if (desktopDisplay()) return orientDesktop(mode);
  const answer = device("orientation:" + mode);
  if (answer !== "later") return answer === "ok";
  pending = { owner: accountKey(), mode, previous };
  return true;
}

function applyFullscreen(enabled: boolean): boolean {
  if (!fullscreenSupported.value) return false;
  const answer = device(enabled ? "fullscreen-on" : "fullscreen-off");
  if (answer !== (enabled ? "1" : "0")) return false;
  fullscreenOn.value = enabled;
  return true;
}

export function displayFrame(): boolean {
  const owner = accountKey();
  if (!owner) return false;
  readDisplay();
  const wanted = design.value;
  if (pending && pending.owner === owner && wanted.orientation === pending.mode) {
    const status = device("orientation-confirm:" + pending.mode);
    if (status === "later") return true;
    const { previous } = pending;
    pending = undefined;
    if (status !== "ok") {
      updateDesign({ ...wanted, orientation: previous });
      orientationOn.value = previous;
      if (applied) applied.orientation = previous;
      return true;
    }
  }
  if (applied?.owner === owner && applied.orientation === wanted.orientation &&
      applied.fullscreen === wanted.fullscreen) return false;
  const mode = clampOrientation(wanted.orientation);
  if (orientationSupported.value) applyOrientation(mode, 0);
  if (fullscreenOn.value !== wanted.fullscreen) applyFullscreen(wanted.fullscreen);
  applied = { owner, orientation: mode, fullscreen: wanted.fullscreen };
  orientationOn.value = mode;
  return true;
}

export function setOrientation(value: number): boolean {
  const mode = clampOrientation(value);
  const before = design.value;
  if (mode === before.orientation) return true;
  const owner = accountKey();
  const previous = pending?.owner === owner ? pending.previous : before.orientation;
  if (!owner || !applyOrientation(mode, previous)) return false;
  updateDesign({ ...before, orientation: mode });
  if (design.value.orientation !== mode) return false;
  orientationOn.value = mode;
  applied = { owner, orientation: mode, fullscreen: before.fullscreen };
  return true;
}

export function setFullscreen(enabled: boolean): boolean {
  const before = design.value;
  if (!accountKey() || !applyFullscreen(enabled)) return false;
  updateDesign({ ...before, fullscreen: enabled });
  applied = { owner: accountKey(), orientation: before.orientation, fullscreen: enabled };
  return true;
}

export function displayKey(event: KeyEvent): boolean {
  if (event.key !== "F11" && event.key !== "Escape") return false;
  readDisplay(true);
  const decision = displayKeyDecision(event.key, fullscreenSupported.value, fullscreenOn.value);
  if (!decision) return false;
  return setFullscreen(decision === "toggle" ? !fullscreenOn.value : false);
}

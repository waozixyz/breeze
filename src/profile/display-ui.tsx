// The display section of 2.1.62, shown at the top of Appearance. Computers
// have no sensor; only a computer with X11 fullscreen support sees the switch.

import { ToggleButton, ToggleButtonGroup } from "ziran/mui/material";
import {
  desktopDisplay,
  fullscreenOn,
  fullscreenSupported,
  orientationOn,
  orientationSupported,
  readDisplay,
  setFullscreen,
  setOrientation,
} from "./display";
import { t } from "../i18n/locale";

const modes = [0, 1, 2, 3];
const names = [
  "orientation_system",
  "orientation_portrait",
  "orientation_landscape",
  "orientation_sensor",
];

export function DisplayOptions(props: { locale: () => number }) {
  const text = (key: string) => t(props.locale(), key);
  readDisplay();
  const desktop = desktopDisplay();
  return (
    <div className="mui-stack breeze-display" when={orientationSupported.value}>
      <h3>{text("settings_section_display")}</h3>
      <ToggleButtonGroup
        exclusive
        value={orientationOn.value}
        aria-label={text("orientation_label")}
        className="breeze-options"
        onChange={(_, mode: number | null) => {
          if (mode !== null) setOrientation(mode);
        }}
      >
        {modes.map((mode) => (
          <ToggleButton key={mode} value={mode} when={mode !== 3 || !desktop}>
            {text(names[mode])}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
      <ToggleButton
        id="breeze-fullscreen"
        value="fullscreen"
        selected={fullscreenOn.value}
        when={fullscreenSupported.value}
        aria-label={text("fullscreen_label")}
        onChange={(_, enabled: boolean) => setFullscreen(enabled)}
      >
        {text("fullscreen_label")}
      </ToggleButton>
    </div>
  );
}

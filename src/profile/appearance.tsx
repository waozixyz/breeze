import { IconButton, ToggleButton, ToggleButtonGroup } from "ziran/mui/material";
import { TextField } from "ziran/mui/text-field";
import { Slider } from "ziran/mui/slider";
import { normalizeColor } from "ziran/mui/colors";
import { design, defaults, hex, nightMode, type Design } from "./theme";
import { themeColors, themeNames } from "./themes";
import {
  grid,
  pins,
  updateDesign,
  updateLayout,
  word
} from "../navigation/launcher-state";
import { LauncherIcon } from "./launch-ui";
import { DisplayOptions } from "./display-ui";
import { t } from "../i18n/locale";

const densities: Design["density"][] = ["compact", "standard", "comfortable"];
const swatches = ["#1976d2", "#7043c9", "#bc3267", "#bb4d12", "#00806c"];

function applyColor(value: string) {
  hex.value = value;
  const color = normalizeColor(value);
  if (value === "" || color) {
    updateDesign({ ...design.value, color, theme: color ? "" : design.value.theme });
  }
}

export const customAccent = {
  active: () => design.value.color !== "",
  clear: () => applyColor("")
};

export function resetDesign() {
  hex.value = "";
  updateLayout(pins.value, grid.value, defaults);
}

function setTheme(name: string) {
  hex.value = "";
  updateDesign({
    ...design.value,
    color: "",
    theme: design.value.theme === name ? "" : name
  });
}

export function Appearance(props: { locale: () => number }) {
  const text = (key: string) => t(props.locale(), key);
  const night = nightMode.value;
  return (
    <div className="mui-stack breeze-appearance">
      <DisplayOptions locale={props.locale} />
      <div className="mui-row breeze-color-field">
        <TextField
          id="breeze-color"
          label={() => text("theme_color")}
          value={() => hex.value}
          onInput={applyColor}
          maxLength={7}
          placeholder={() => "#1976d2"}
          error={() => (hex.value && !normalizeColor(hex.value) ? "#RRGGBB" : "")}
        />
        <IconButton
          disabled={!hex.value}
          aria-label={word(props.locale(), "clear_button")}
          onClick={customAccent.clear}
        >
          ×
        </IconButton>
      </div>
      <div className="mui-row breeze-swatches">
        {swatches.map((color) => (
          <IconButton
            key={color}
            aria-pressed={design.value.color === color}
            aria-label={text("theme_color") + " " + color}
            onClick={() => applyColor(color)}
          >
            <span style={"background:" + color} />
          </IconButton>
        ))}
      </div>
      <h3>{text("theme_label")}</h3>
      <div className="mui-row breeze-themes" role="group" aria-label={text("theme_label")}>
        {themeNames.map((name) => {
          const colors = themeColors(name, night)!;
          return (
            <button
              key={name}
              type="button"
              className="breeze-theme-chip"
              aria-pressed={design.value.theme === name}
              onClick={() => setTheme(name)}
            >
              <span
                aria-hidden="true"
                style={
                  "background:" + colors.background +
                  ";border-color:" + colors.circle +
                  ";box-shadow:inset 0 0 0 3px " + colors.button
                }
              />
              {text("theme_" + name)}
            </button>
          );
        })}
      </div>
      <h3>{text("theme_radius") + " · " + design.value.radius + " px"}</h3>
      <Slider
        id="breeze-radius"
        label={() => text("theme_radius")}
        min={0}
        max={24}
        step={1}
        value={() => design.value.radius}
        onChange={(value) =>
          updateDesign({ ...design.value, radius: Number(value) })
        }
      />
      <h3>{text("theme_density")}</h3>
      <ToggleButtonGroup
        exclusive
        value={design.value.density}
        aria-label={text("theme_density")}
        className="breeze-options"
        onChange={(_, density: Design["density"] | null) => {
          if (density) {
            updateDesign({ ...design.value, density });
          }
        }}
      >
        {densities.map((density) => (
          <ToggleButton key={density} value={density}>
            {text("theme_" + density)}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
      <LauncherIcon locale={props.locale} />
    </div>
  );
}

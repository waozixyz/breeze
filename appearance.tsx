import { IconButton, ToggleButton, ToggleButtonGroup } from "ziran/mui/material";
import { TextField } from "ziran/mui/text-field";
import { Slider } from "ziran/mui/slider";
import { normalizeColor } from "ziran/mui/colors";
import { design, defaults, hex, type Design } from "./theme";
import {
  grid,
  navigationTop,
  pins,
  updateDesign,
  updateLayout,
  word
} from "./launcher-state";
import { t } from "./locale";

const densities: Design["density"][] = ["compact", "standard", "comfortable"];
const swatches = ["#1976d2", "#7043c9", "#bc3267", "#bb4d12", "#00806c"];

function applyColor(value: string) {
  hex.value = value;
  const color = normalizeColor(value);
  if (value === "" || color) {
    updateDesign({ color, radius: design.value.radius, density: design.value.density });
  }
}

export const customAccent = {
  active: () => design.value.color !== "",
  clear: () => applyColor("")
};

export function resetDesign() {
  hex.value = "";
  updateLayout(pins.value, grid.value, false, defaults);
}

export function Appearance(props: { locale: () => number }) {
  const text = (key: string) => t(props.locale(), key);
  return (
    <div className="mui-stack breeze-appearance">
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
      <h3>{text("theme_radius") + " · " + design.value.radius + " px"}</h3>
      <Slider
        id="breeze-radius"
        label={() => text("theme_radius")}
        min={0}
        max={24}
        step={1}
        value={() => design.value.radius}
        onChange={(value) =>
          updateDesign({
            color: design.value.color,
            radius: Number(value),
            density: design.value.density
          })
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
            updateDesign({
              color: design.value.color,
              radius: design.value.radius,
              density
            });
          }
        }}
      >
        {densities.map((density) => (
          <ToggleButton key={density} value={density}>
            {text("theme_" + density)}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
      <h3>{text("navigation_placement")}</h3>
      <ToggleButtonGroup
        exclusive
        value={navigationTop.value ? "top" : "bottom"}
        aria-label={text("navigation_placement")}
        className="breeze-options"
        onChange={(_, placement: string | null) => {
          if (placement) {
            updateLayout(pins.value, grid.value, placement === "top");
          }
        }}
      >
        <ToggleButton id="breeze-nav-bottom" value="bottom">
          {text("navigation_bottom")}
        </ToggleButton>
        <ToggleButton id="breeze-nav-top" value="top">
          {text("navigation_top")}
        </ToggleButton>
      </ToggleButtonGroup>
    </div>
  );
}

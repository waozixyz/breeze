// The thirteen ready-made palettes of 2.1.62, ported from the old catalog.
// Every field is one of the old KSS colors; text keeps its old contrast.

export type ThemeColors = {
  background: string;
  surface: string;
  text: string;
  circle: string;
  button: string;
  buttonHover: string;
  icon: string;
  link: string;
};

const light: Record<string, ThemeColors> = {
  sky: {
    background: "#e2eefc",
    surface: "#d4e4f5",
    text: "#24487c",
    circle: "#7eb7e6",
    button: "#a6cff2",
    buttonHover: "#689ed7",
    icon: "#e2eefc",
    link: "#4a90e2"
  },
  ocean: {
    background: "#d0e8f8",
    surface: "#c0ddee",
    text: "#1a4070",
    circle: "#5aa0d0",
    button: "#80c0e0",
    buttonHover: "#4090d0",
    icon: "#d0e8f8",
    link: "#2080c0"
  },
  forest: {
    background: "#e0f0e0",
    surface: "#d1e5d1",
    text: "#2a5030",
    circle: "#60b070",
    button: "#a0d0b0",
    buttonHover: "#70c090",
    icon: "#e0f0e0",
    link: "#409050"
  },
  sunset: {
    background: "#f8e8d8",
    surface: "#ecd8c6",
    text: "#502814",
    circle: "#d08050",
    button: "#f0c0a0",
    buttonHover: "#e09060",
    icon: "#f8e8d8",
    link: "#c06030"
  },
  lavender: {
    background: "#f0e8f8",
    surface: "#e2d7ee",
    text: "#402860",
    circle: "#9070b0",
    button: "#c0a0d0",
    buttonHover: "#a080c0",
    icon: "#f0e8f8",
    link: "#705090"
  },
  cherry: {
    background: "#f8d8e0",
    surface: "#ecc9d2",
    text: "#602030",
    circle: "#d06080",
    button: "#f0a0b0",
    buttonHover: "#e07090",
    icon: "#f8d8e0",
    link: "#c04060"
  },
  dawn: {
    background: "#f5e9df",
    surface: "#e7d9d0",
    text: "#393b4a",
    circle: "#e07a6d",
    button: "#8fcfc6",
    buttonHover: "#62b8b0",
    icon: "#f5e9df",
    link: "#c8625c"
  },
  sage: {
    background: "#e8ecdf",
    surface: "#d9e0d0",
    text: "#354438",
    circle: "#82a07d",
    button: "#b6c9a6",
    buttonHover: "#94af84",
    icon: "#e8ecdf",
    link: "#5d8268"
  },
  sepia: {
    background: "#f3e4c8",
    surface: "#e4cfaa",
    text: "#3f2b1c",
    circle: "#b8763f",
    button: "#d8b072",
    buttonHover: "#c79151",
    icon: "#f8eed6",
    link: "#8f5b2f"
  },
  mono: {
    background: "#c0c0c0",
    surface: "#d4d0c8",
    text: "#000000",
    circle: "#808080",
    button: "#c0c0c0",
    buttonHover: "#e8e8e8",
    icon: "#000000",
    link: "#000080"
  },
  mint: {
    background: "#e4f4ee",
    surface: "#d2e7df",
    text: "#1e453a",
    circle: "#4bb69a",
    button: "#98d8c6",
    buttonHover: "#70c7b2",
    icon: "#e4f4ee",
    link: "#2d8f78"
  },
  cobalt: {
    background: "#e7eaf4",
    surface: "#d7ddec",
    text: "#19274a",
    circle: "#4f67c8",
    button: "#a9b8ef",
    buttonHover: "#7d92e0",
    icon: "#e7eaf4",
    link: "#354fb5"
  },
  sweet: {
    background: "#eeeeee",
    surface: "#ececec",
    text: "#31363d",
    circle: "#c50ed2",
    button: "#d5d5d5",
    buttonHover: "#c50ed2",
    icon: "#31363d",
    link: "#e323f0"
  }
};

const dark: Record<string, ThemeColors> = {
  sky: {
    background: "#182838",
    surface: "#223648",
    text: "#b0d0ea",
    circle: "#5080b0",
    button: "#305070",
    buttonHover: "#407090",
    icon: "#b0d0ea",
    link: "#60a0d0"
  },
  ocean: {
    background: "#102540",
    surface: "#1c3450",
    text: "#98c0de",
    circle: "#306090",
    button: "#204060",
    buttonHover: "#305575",
    icon: "#98c0de",
    link: "#5090c0"
  },
  forest: {
    background: "#153020",
    surface: "#203c2a",
    text: "#b4d0b4",
    circle: "#356545",
    button: "#254530",
    buttonHover: "#305540",
    icon: "#b4d0b4",
    link: "#508060"
  },
  sunset: {
    background: "#301810",
    surface: "#3e2418",
    text: "#e0b090",
    circle: "#804028",
    button: "#502818",
    buttonHover: "#603525",
    icon: "#e0b090",
    link: "#c05030"
  },
  lavender: {
    background: "#201530",
    surface: "#2e2042",
    text: "#c4a8d0",
    circle: "#503570",
    button: "#352050",
    buttonHover: "#453065",
    icon: "#c4a8d0",
    link: "#9060b0"
  },
  cherry: {
    background: "#301520",
    surface: "#40202a",
    text: "#d298a8",
    circle: "#703045",
    button: "#452028",
    buttonHover: "#553038",
    icon: "#d298a8",
    link: "#b04060"
  },
  dawn: {
    background: "#27222c",
    surface: "#352d38",
    text: "#e9c7b7",
    circle: "#b85f60",
    button: "#3a6b70",
    buttonHover: "#4d8385",
    icon: "#e9c7b7",
    link: "#d07267"
  },
  sage: {
    background: "#1f2a22",
    surface: "#2d3a30",
    text: "#c7d4c0",
    circle: "#5f8165",
    button: "#3c5440",
    buttonHover: "#4e6650",
    icon: "#c7d4c0",
    link: "#8ba070"
  },
  sepia: {
    background: "#251a12",
    surface: "#332418",
    text: "#f1d8b0",
    circle: "#a36532",
    button: "#5a3c24",
    buttonHover: "#724b2c",
    icon: "#f1d8b0",
    link: "#d59152"
  },
  mono: {
    background: "#202020",
    surface: "#303030",
    text: "#f0f0f0",
    circle: "#808080",
    button: "#404040",
    buttonHover: "#585858",
    icon: "#f0f0f0",
    link: "#80a0ff"
  },
  mint: {
    background: "#122d28",
    surface: "#1b3b34",
    text: "#b9e4d5",
    circle: "#2e8272",
    button: "#25554b",
    buttonHover: "#32695e",
    icon: "#b9e4d5",
    link: "#6ec8b0"
  },
  cobalt: {
    background: "#121833",
    surface: "#1b2445",
    text: "#c2ccf5",
    circle: "#384ca8",
    button: "#273573",
    buttonHover: "#34458b",
    icon: "#c2ccf5",
    link: "#8ea0f0"
  },
  sweet: {
    background: "#161925",
    surface: "#181b28",
    text: "#c3c7d1",
    circle: "#c50ed2",
    button: "#202435",
    buttonHover: "#c50ed2",
    icon: "#c3c7d1",
    link: "#e323f0"
  }
};

export const themeNames: string[] = [
  "sky",
  "ocean",
  "forest",
  "sunset",
  "lavender",
  "cherry",
  "dawn",
  "sage",
  "sepia",
  "mono",
  "mint",
  "cobalt",
  "sweet"
];

export function themeColors(name: string, night: boolean): ThemeColors | undefined {
  return (night ? dark : light)[name];
}

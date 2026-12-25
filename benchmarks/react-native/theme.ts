import { useColorScheme } from "react-native";

export interface Theme {
  dark: boolean;
  background: string;
  surface: string;
  text: string;
  muted: string;
  divider: string;
  primary: string;
  onPrimary: string;
  tonal: string;
  onTonal: string;
  scrim: string;
}

const light: Theme = {
  dark: false,
  background: "#fafafa",
  surface: "#ffffff",
  text: "#17212b",
  muted: "#53616f",
  divider: "#c4cdd5",
  primary: "#00796b",
  onPrimary: "#ffffff",
  tonal: "#e0f2f1",
  onTonal: "#17212b",
  scrim: "rgba(0, 0, 0, 0.32)"
};

const dark: Theme = {
  dark: true,
  background: "#121212",
  surface: "#1e1e1e",
  text: "#f5f5f5",
  muted: "#b7c1ca",
  divider: "#46515b",
  primary: "#80cbc4",
  onPrimary: "#102e2b",
  tonal: "#24413e",
  onTonal: "#f5f5f5",
  scrim: "rgba(0, 0, 0, 0.6)"
};

export function useTheme(): Theme {
  return useColorScheme() === "dark" ? dark : light;
}

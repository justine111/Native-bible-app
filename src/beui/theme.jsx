import React, { createContext, useContext, useMemo } from "react";
import { useColorScheme } from "react-native";

// Fraunces styles scripture and display text; Plus Jakarta Sans handles controls.
const light = {
  mode: "light",
  bg: "#F2F6FD",
  surface: "#FFFFFF",
  surfaceAlt: "#E6EEFC",
  ink: "#14213B",
  inkSoft: "#52627D",
  line: "#D5E0F2",
  accent: "#8A641D",
  accentSoft: "#F6E9C9",
  accentWarm: "#F2C46D",
  secondary: "#40816A",
  rose: "#D68B9D",
  header: "#071B53",
  cardGradient: "linear-gradient(135deg, #DCE9FF 0%, #F2E2B8 100%)",
  onAccent: "#FFFFFF",
  danger: "#B85F5A",
  scrim: "rgba(8,18,42,0.54)",
  cardTitle: "#10265B",
};

const dark = {
  mode: "dark",
  bg: "#0D1530",
  surface: "#16204A",
  surfaceAlt: "#1C2A58",
  ink: "#F4F1EA",
  inkSoft: "#A3ABC8",
  line: "#2B3870",
  accent: "#F2C46D",
  accentSoft: "#3A3450",
  accentWarm: "#F2C46D",
  secondary: "#9FD1B6",
  rose: "#D68B9D",
  header: "#0D1530",
  cardGradient: "linear-gradient(135deg, #16204A 0%, #211F4B 100%)",
  onAccent: "#0D1530",
  danger: "#F3A6A0",
  scrim: "rgba(5,9,24,0.78)",
  cardTitle: "#F4F1EA",
};

export const HIGHLIGHTS = [
  { id: "gold", color: "#F1D370" },
  { id: "sage", color: "#BFDDB4" },
  { id: "rose", color: "#F0B9C1" },
  { id: "sky", color: "#B0D4F1" },
  { id: "purple", color: "#C9B6E4" },
  { id: "mint", color: "#A8DCCB" },
  { id: "orange", color: "#F2B880" },
  { id: "lavender", color: "#C5C6ED" },
];

export const highlightFill = (id, mode) => {
  const h = HIGHLIGHTS.find((x) => x.id === id);
  if (!h) return "transparent";
  return mode === "dark" ? `${h.color}55` : `${h.color}AA`;
};

export const space = { xs: 4, sm: 10, md: 14, lg: 20, xl: 24, xxl: 32 };
export const radius = { sm: 10, md: 20, lg: 32, pill: 999 };

export const fonts = {
  ui: "PlusJakartaSans_400Regular",
  uiMedium: "PlusJakartaSans_500Medium",
  uiSemibold: "PlusJakartaSans_600SemiBold",
  uiBold: "PlusJakartaSans_700Bold",
  display: "Fraunces_500Medium",
  heading: "Fraunces_600SemiBold",
  scripture: "Fraunces_400Regular",
  scriptureItalic: "Fraunces_400Regular_Italic",
  scriptureBold: "Fraunces_600SemiBold",
  fallbackSerif: "serif",
};

const ThemeContext = createContext(light);

// mode: 'system' | 'light' | 'dark'
export function ThemeProvider({ mode = "system", children }) {
  const system = useColorScheme();
  const resolved = mode === "system" ? system || "light" : mode;
  const theme = useMemo(() => (resolved === "dark" ? dark : light), [resolved]);
  return (
    <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);

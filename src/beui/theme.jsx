import React, { createContext, useContext, useMemo } from "react";
import { useColorScheme } from "react-native";

// Scripture uses Literata; the interface uses the system sans for clear reading controls.
const light = {
  mode: "light",
  bg: "#F2F6FD",
  surface: "#FFFFFF",
  surfaceAlt: "#E6EEFC",
  ink: "#14213B",
  inkSoft: "#52627D",
  line: "#D5E0F2",
  accent: "#09245F",
  accentSoft: "#DDE9FF",
  accentWarm: "#B8860B",
  header: "#071B53",
  cardGradient: "linear-gradient(135deg, #DCE9FF 0%, #F2E2B8 100%)",
  onAccent: "#FFFFFF",
  danger: "#B33D4A",
  scrim: "rgba(8,18,42,0.54)",
  cardTitle: "#10265B",
};

const dark = {
  mode: "dark",
  bg: "#0D1425",
  surface: "#151F36",
  surfaceAlt: "#202E4D",
  ink: "#EDF2FF",
  inkSoft: "#A6B5D2",
  line: "#2C3D60",
  accent: "#9CB9FF",
  accentSoft: "#20355F",
  accentWarm: "#D6A62A",
  header: "#142858",
  cardGradient: "linear-gradient(135deg, #203E81 0%, #75611D 100%)",
  onAccent: "#10204A",
  danger: "#F18E9C",
  scrim: "rgba(0,0,0,0.68)",
  cardTitle: "#F1F4FF",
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

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
export const radius = { sm: 10, md: 16, lg: 24, pill: 999 };

export const fonts = {
  scripture: "Literata_400Regular",
  scriptureBold: "Literata_600SemiBold",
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

import React, { createContext, useContext, useMemo } from "react";
import { useColorScheme } from "react-native";

// Fraunces styles scripture and display text; Plus Jakarta Sans handles controls.
const light = {
  mode: "light",
  bg: "#F4F6FC",
  surface: "#FFFFFF",
  surfaceAlt: "#E9EEFB",
  ink: "#0E1B42",
  inkSoft: "#5E6E94",
  line: "#D8E0F2",
  accent: "#3268E8",
  accentSoft: "#E4ECFF",
  accentWarm: "#F0B83B",
  secondary: "#5273C9",
  rose: "#D68B9D",
  header: "#06133C",
  cardGradient: "linear-gradient(135deg, #E5ECFF 0%, #FFF0CC 100%)",
  onAccent: "#FFFFFF",
  danger: "#B85F5A",
  scrim: "rgba(8,18,42,0.54)",
  cardTitle: "#0E1B42",
};

const dark = {
  mode: "dark",
  bg: "#050D2B",
  surface: "#0C1740",
  surfaceAlt: "#15224D",
  ink: "#F5F7FF",
  inkSoft: "#AFBCE0",
  line: "#293966",
  accent: "#7FA2FF",
  accentSoft: "#1D2D58",
  accentWarm: "#FFC744",
  secondary: "#9EB7F4",
  rose: "#D68B9D",
  header: "#020B31",
  cardGradient: "linear-gradient(135deg, #0C1740 0%, #1B2854 100%)",
  onAccent: "#07153A",
  danger: "#F3A6A0",
  scrim: "rgba(3,8,28,0.8)",
  cardTitle: "#F5F7FF",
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

import React, { createContext, useContext, useMemo } from "react";
import { useColorScheme } from "react-native";

// beUI tokens. Lapis blue on cool slate. Scripture is set in Literata, the UI in the system sans.
const light = {
  mode: "light",
  bg: "#FFFFFF",
  surface: "#FFFFFF",
  surfaceAlt: "#E7EBEA",
  ink: "#14202B",
  inkSoft: "#000000",
  line: "#D3DAD8",
  accent: "#021A54",
  accentSoft: "#DCE5F6",
  cardGradient: "linear-gradient(135deg, #FFFFFF 0%, #FFFFFF 100%)",
  onAccent: "#FFFFFF",
  danger: "#B3402F",
  scrim: "rgba(10,16,22,0.45)",
  cardTitle: "#021A54",
};

const dark = {
  mode: "dark",
  bg: "#151515",
  surface: "#151515",
  surfaceAlt: "#1F2830",
  ink: "#E7ECF1",
  inkSoft: "#93A1AE",
  line: "#2A343D",
  accent: "#8DB0FF",
  accentSoft: "#1E2D4B",
  cardGradient: "linear-gradient(135deg, #1F2830 0%, #1E2D4B 100%)",
  onAccent: "#0E1318",
  danger: "#F08A78",
  scrim: "rgba(0,0,0,0.6)",
  cardTitle: "#FFFFFF",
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
export const radius = { sm: 8, md: 12, lg: 20, pill: 999 };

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

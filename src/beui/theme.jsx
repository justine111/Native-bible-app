import React, { createContext, useContext, useMemo } from "react";
import { useColorScheme } from "react-native";

// Inter for the interface, Newsreader for scripture. Neutral surfaces, one blue accent.
const light = {
  mode: "light",
  bg: "#F7F8FA",
  surface: "#FFFFFF",
  surfaceAlt: "#F1F3F6",
  ink: "#101828",
  inkSoft: "#667085",
  line: "#E4E7EC",
  accent: "#2F5BEA",
  accentSoft: "#EEF2FF",
  accentWarm: "#F5B93A",
  secondary: "#475467",
  rose: "#E5586E",
  header: "#101828",
  cardGradient: "linear-gradient(135deg, #EEF2FF 0%, #FFF6E0 100%)",
  onAccent: "#FFFFFF",
  danger: "#D92D20",
  scrim: "rgba(16,24,40,0.55)",
  cardTitle: "#101828",
  storyRing: "#123458",
  storyRingText: "#FFFFFF",
};

const dark = {
  mode: "dark",
  bg: "#0B0F1A",
  surface: "#121826",
  surfaceAlt: "#1A2133",
  ink: "#F2F4F7",
  inkSoft: "#98A2B3",
  line: "#242C3F",
  accent: "#7C9BFF",
  accentSoft: "#1B2547",
  accentWarm: "#FFC857",
  secondary: "#B5C0D6",
  rose: "#F27A8D",
  header: "#F2F4F7",
  cardGradient: "linear-gradient(135deg, #121826 0%, #1A2133 100%)",
  onAccent: "#0B0F1A",
  danger: "#F97066",
  scrim: "rgba(2,6,18,0.75)",
  cardTitle: "#F2F4F7",
  storyRing: "#123458",
  storyRingText: "#FFFFFF",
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

// 4 / 8 point spacing. Screens use lg (16) as their side margin.
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
// Buttons use 12, cards md (16), photo cards and sheets lg (20).
export const radius = { sm: 8, md: 16, lg: 20, pill: 999 };

export const fonts = {
  ui: "Inter_400Regular",
  uiMedium: "Inter_500Medium",
  uiSemibold: "Inter_600SemiBold",
  uiBold: "Inter_700Bold",
  display: "Inter_700Bold",
  heading: "Inter_600SemiBold",
  scripture: "Newsreader_400Regular",
  scriptureItalic: "Newsreader_400Regular_Italic",
  scriptureBold: "Newsreader_600SemiBold",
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

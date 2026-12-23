import React, { useId } from "react";
import { ImageBackground, StyleSheet, View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { radius, useTheme } from "../beui";

export default function PhotoHero({ source, children, style }) {
  const t = useTheme();
  const gradientId = useId().replace(/[^a-zA-Z0-9_-]/g, "");

  return (
    <View
      style={[
        {
          height: 300,
          overflow: "hidden",
          borderRadius: radius.lg,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: t.line,
          backgroundColor: t.surface,
        },
        style,
      ]}
    >
      <ImageBackground source={source} resizeMode="cover" style={{ flex: 1 }}>
        <Svg
          pointerEvents="none"
          width="100%"
          height="100%"
          style={StyleSheet.absoluteFill}
        >
          <Defs>
            <LinearGradient id={gradientId} x1="0%" y1="0%" x2="0%" y2="100%">
              <Stop offset="0%" stopColor="#0D1530" stopOpacity="0.08" />
              <Stop offset="38%" stopColor="#0D1530" stopOpacity="0.22" />
              <Stop offset="100%" stopColor="#0D1530" stopOpacity="0.97" />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill={`url(#${gradientId})`} />
        </Svg>
        <View style={{ flex: 1, justifyContent: "flex-end", padding: 20, gap: 8 }}>
          {children}
        </View>
      </ImageBackground>
    </View>
  );
}

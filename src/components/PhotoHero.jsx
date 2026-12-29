import React, { useEffect, useId, useState } from "react";
import { Image, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { radius, useTheme } from "../beui";

export default function PhotoHero({
  source,
  fallbackSource,
  children,
  style,
  variant = "card",
}) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const gradientId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const background = variant === "background";
  const sourceUri =
    source && typeof source === "object" && "uri" in source ? source.uri : null;
  const [sourceFailed, setSourceFailed] = useState(false);

  useEffect(() => {
    setSourceFailed(false);
  }, [sourceUri]);

  return (
    <View
      style={[
        {
          height: 300,
          overflow: "hidden",
          borderRadius: background ? 0 : radius.lg,
          borderWidth: background ? 0 : StyleSheet.hairlineWidth,
          borderColor: t.line,
          backgroundColor: t.bg,
        },
        style,
      ]}
    >
      <View style={{ flex: 1 }}>
        <Image
          source={sourceFailed && fallbackSource ? fallbackSource : source}
          resizeMode="cover"
          resizeMethod="resize"
          resizeMultiplier={3}
          onError={() => {
            if (fallbackSource) setSourceFailed(true);
          }}
          style={StyleSheet.absoluteFillObject}
        />
        <Svg
          pointerEvents="none"
          width="100%"
          height="100%"
          style={StyleSheet.absoluteFill}
        >
          <Defs>
            <LinearGradient id={gradientId} x1="0%" y1="0%" x2="0%" y2="100%">
              <Stop
                offset="0%"
                stopColor="#0D1530"
                stopOpacity={background ? "0.28" : "0.08"}
              />
              <Stop
                offset="38%"
                stopColor="#0D1530"
                stopOpacity={background ? "0.12" : "0.22"}
              />
              <Stop
                offset="62%"
                stopColor="#0D1530"
                stopOpacity={background ? "0.3" : "0.51"}
              />
              <Stop offset="100%" stopColor="#0D1530" stopOpacity="0.97" />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill={`url(#${gradientId})`} />
        </Svg>
        <View
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            zIndex: 2,
            elevation: 2,
            justifyContent: "flex-end",
            paddingHorizontal: 20,
            paddingTop: background ? insets.top + 20 : 20,
            paddingBottom: 20,
            gap: 8,
          }}
        >
          {children}
        </View>
      </View>
    </View>
  );
}

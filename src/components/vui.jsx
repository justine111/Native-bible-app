import React from "react";
import { Pressable, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { BText, Button, IconButton, useTheme } from "../beui";

// Button and IconButton now live in beui (fixed there). This file keeps the older import
// path working and holds the extra controls used by the reader, the verse sheet and the player.
export { Button, IconButton };

export const VIconButton = (props) => <IconButton variant="outline" {...props} />;
export const VPill = ({ tone = "solid", style, ...rest }) => (
  <Button variant={tone} style={[{ alignSelf: "flex-start", flexShrink: 0 }, style]} {...rest} />
);

// Large circular play / pause button for the audio player.
export function PlayButton({ playing, onPress, size = 60 }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={playing ? "Pause" : "Play"}
      style={({ pressed }) => ({
        width: size,
        height: size,
        borderRadius: size / 2,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: t.accent,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <Ionicons
        name={playing ? "pause" : "play"}
        size={size * 0.46}
        color={t.onAccent}
        style={playing ? undefined : { marginLeft: 3 }}
      />
    </Pressable>
  );
}

// Icon over a short label, four to a row. Used in the verse action sheet.
export function VTile({ icon, label, onPress, active, disabled }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: !!active, disabled: !!disabled }}
      style={{ width: "25%", alignItems: "center", gap: 6, opacity: disabled ? 0.4 : 1 }}
    >
      <View
        style={{
          width: 52,
          height: 52,
          borderRadius: 26,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: active ? t.accent : t.accentSoft,
        }}
      >
        <Ionicons name={icon} size={22} color={active ? t.onAccent : t.accent} />
      </View>
      <BText variant="caption" numberOfLines={1} style={{ fontSize: 12 }}>
        {label}
      </BText>
    </Pressable>
  );
}

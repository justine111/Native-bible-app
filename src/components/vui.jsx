import React from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { BText, radius, space, useTheme } from "../beui";

// Versea controls: plain Pressable + inline styles driven by the theme, so they
// render correctly on every screen. Button and IconButton keep the same props as the
// beui versions, so screens only need to import them from here.

// variant: "solid" | "soft" | "outline" | "ghost"
export function Button({
  label,
  onPress,
  icon,
  variant = "solid",
  disabled,
  loading,
  small,
  style,
  accessibilityLabel,
}) {
  const t = useTheme();
  const solid = variant === "solid";
  const soft = variant === "soft";
  const outline = variant === "outline";
  const bg = solid ? t.accent : soft ? t.accentSoft : outline ? t.surface : "transparent";
  const fg = solid ? t.onAccent : outline ? t.ink : t.accent;
  const off = disabled || loading;
  return (
    <Pressable
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || label}
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      style={({ pressed }) => [
        {
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
          minHeight: small ? 40 : 48,
          paddingHorizontal: small ? 14 : 20,
          borderRadius: radius.pill,
          backgroundColor: bg,
          borderWidth: outline ? 1 : 0,
          borderColor: t.line,
          opacity: disabled ? 0.4 : pressed ? 0.85 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={small ? 17 : 19} color={fg} /> : null}
          <BText variant="label" color={fg} numberOfLines={1} style={{ flexShrink: 1 }}>
            {label}
          </BText>
        </>
      )}
    </Pressable>
  );
}

// variant: "plain" (no border) or "outline" (round, bordered). size is the glyph size.
export function IconButton({
  icon,
  onPress,
  size = 22,
  active,
  color,
  disabled,
  label,
  variant = "plain",
  style,
}) {
  const t = useTheme();
  const outline = variant === "outline";
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={label || icon}
      accessibilityState={{ disabled: !!disabled, selected: !!active }}
      style={({ pressed }) => [
        {
          width: 44,
          height: 44,
          borderRadius: 22,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: active ? (outline ? t.accent : t.accentSoft) : pressed ? t.surfaceAlt : outline ? t.surface : "transparent",
          borderWidth: outline ? 1 : 0,
          borderColor: active ? t.accent : t.line,
          opacity: disabled ? 0.4 : 1,
        },
        style,
      ]}
    >
      <Ionicons name={icon} size={size} color={color || (active ? (outline ? t.onAccent : t.accent) : t.ink)} />
    </Pressable>
  );
}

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
      <Ionicons name={playing ? "pause" : "play"} size={size * 0.46} color={t.onAccent} style={playing ? undefined : { marginLeft: 3 }} />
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

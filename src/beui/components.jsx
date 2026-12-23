import React, { useId } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";
import { fonts, radius, space, useTheme } from "./theme";

const VARIANTS = {
  display: {
    fontFamily: fonts.display,
    fontSize: 32,
    lineHeight: 42,
    fontWeight: "500",
    letterSpacing: -0.4,
  },
  title: {
    fontFamily: fonts.heading,
    fontSize: 23,
    lineHeight: 32,
    fontWeight: "600",
    letterSpacing: -0.2,
  },
  heading: {
    fontFamily: fonts.heading,
    fontSize: 19,
    lineHeight: 28,
    fontWeight: "600",
  },
  body: {
    fontFamily: fonts.ui,
    fontSize: 16,
    lineHeight: 26,
    fontWeight: "400",
  },
  caption: {
    fontFamily: fonts.ui,
    fontSize: 13,
    lineHeight: 20,
    fontWeight: "400",
  },
  label: {
    fontFamily: fonts.uiSemibold,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "600",
  },
};

export function BText({
  variant = "body",
  soft,
  accent,
  color,
  style,
  children,
  ...rest
}) {
  const t = useTheme();
  return (
    <Text
      {...rest}
      style={[
        VARIANTS[variant],
        { color: color || (accent ? t.accent : soft ? t.inkSoft : t.ink) },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

export function Screen({ children, style, edges = ["top"] }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const glowId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  return (
    <View
      style={[
        {
          flex: 1,
          backgroundColor: t.bg,
          paddingTop: edges.includes("top") ? insets.top : 0,
          paddingBottom: edges.includes("bottom") ? insets.bottom : 0,
        },
        style,
      ]}
    >
      <Svg
        pointerEvents="none"
        width="100%"
        height="100%"
        style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}
      >
        <Defs>
          <RadialGradient id={glowId} cx="92%" cy="5%" rx="78%" ry="58%">
            <Stop offset="0%" stopColor={t.rose} stopOpacity="0.15" />
            <Stop offset="100%" stopColor={t.rose} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${glowId})`} />
      </Svg>
      {children}
    </View>
  );
}

export function Surface({ children, style, onPress, ...rest }) {
  const t = useTheme();
  const base = {
    backgroundColor: t.surface,
    borderRadius: radius.md,
    borderWidth: 0.5,
    borderColor: t.line,
    padding: space.lg,
  };
  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [
          base,
          pressed && { backgroundColor: t.surfaceAlt },
          style,
        ]}
        {...rest}
      >
        {children}
      </Pressable>
    );
  }
  return (
    <View style={[base, style]} {...rest}>
      {children}
    </View>
  );
}

export function IconButton({
  icon,
  onPress,
  size = 22,
  active,
  color,
  disabled,
  label,
  style,
}) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label || icon}
      hitSlop={8}
      style={({ pressed }) => [
        {
          width: 40,
          height: 40,
          borderRadius: radius.pill,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: active
            ? t.accentSoft
            : pressed
              ? t.surfaceAlt
              : "transparent",
          opacity: disabled ? 0.35 : 1,
        },
        style,
      ]}
    >
      <Ionicons
        name={icon}
        size={size}
        color={color || (active ? t.accent : t.ink)}
      />
    </Pressable>
  );
}

export function Button({
  label,
  onPress,
  icon,
  variant = "solid",
  disabled,
  loading,
  small,
  style,
}) {
  const t = useTheme();
  const solid = variant === "solid";
  const soft = variant === "soft";
  const bg = solid ? t.accent : soft ? t.surfaceAlt : "transparent";
  const fg = solid ? t.onAccent : soft ? t.ink : t.inkSoft;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      style={({ pressed }) => [
        {
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
          minHeight: small ? 36 : 46,
          paddingHorizontal: small ? 14 : 20,
          borderRadius: radius.pill,
          backgroundColor: bg,
          opacity: disabled ? 0.4 : pressed ? 0.8 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon ? (
            <Ionicons name={icon} size={small ? 16 : 18} color={fg} />
          ) : null}
          <BText variant="label" color={fg}>
            {label}
          </BText>
        </>
      )}
    </Pressable>
  );
}

export function Chip({ label, selected, onPress, dot, style }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      style={[
        {
          flexDirection: "row",
          alignItems: "center",
          gap: 6,
          paddingHorizontal: 14,
          height: 34,
          borderRadius: radius.pill,
          borderWidth: 1,
          borderColor: selected ? t.accent : t.line,
          backgroundColor: selected ? t.accentSoft : "transparent",
        },
        style,
      ]}
    >
      {dot ? (
        <View
          style={{
            width: 10,
            height: 10,
            borderRadius: 5,
            backgroundColor: dot,
          }}
        />
      ) : null}
      <BText variant="label" color={selected ? t.accent : t.ink}>
        {label}
      </BText>
    </Pressable>
  );
}

export function Segmented({ options, value, onChange, style }) {
  const t = useTheme();
  return (
    <View
      style={[
        {
          flexDirection: "row",
          backgroundColor: t.surfaceAlt,
          borderRadius: radius.pill,
          padding: 3,
        },
        style,
      ]}
    >
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            style={{
              flex: 1,
              height: 34,
              alignItems: "center",
              justifyContent: "center",
              borderRadius: radius.pill,
              backgroundColor: on ? t.surface : "transparent",
            }}
          >
            <BText variant="label" color={on ? t.ink : t.inkSoft}>
              {o.label}
            </BText>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Row({ title, subtitle, right, icon, onPress, style }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [
        {
          flexDirection: "row",
          alignItems: "center",
          gap: space.md,
          paddingVertical: space.md,
          paddingHorizontal: space.lg,
          borderRadius: radius.md,
          backgroundColor: pressed ? t.surfaceAlt : "transparent",
        },
        style,
      ]}
    >
      {icon ? <Ionicons name={icon} size={20} color={t.inkSoft} /> : null}
      <View style={{ flex: 1 }}>
        <BText variant="heading">{title}</BText>
        {subtitle ? (
          <BText
            variant="caption"
            soft
            numberOfLines={2}
            style={{ marginTop: 2 }}
          >
            {subtitle}
          </BText>
        ) : null}
      </View>
      {right}
    </Pressable>
  );
}

export function Divider({ style }) {
  const t = useTheme();
  return <View style={[{ height: 1, backgroundColor: t.line }, style]} />;
}

export function ProgressBar({ value = 0, style }) {
  const t = useTheme();
  return (
    <View
      style={[
        {
          height: 4,
          borderRadius: 2,
          backgroundColor: t.surfaceAlt,
          overflow: "hidden",
        },
        style,
      ]}
    >
      <View
        style={{
          height: 4,
          width: `${Math.max(0, Math.min(1, value)) * 100}%`,
          backgroundColor: t.accent,
        }}
      />
    </View>
  );
}

export function EmptyState({ icon = "book-outline", title, body, action }) {
  const t = useTheme();
  return (
    <View style={{ alignItems: "center", padding: space.xxl, gap: space.sm }}>
      <Ionicons name={icon} size={36} color={t.inkSoft} />
      <BText variant="heading" style={{ textAlign: "center" }}>
        {title}
      </BText>
      {body ? (
        <BText variant="body" soft style={{ textAlign: "center" }}>
          {body}
        </BText>
      ) : null}
      {action}
    </View>
  );
}

export function Field({ style, inputStyle, multiline, ...rest }) {
  const t = useTheme();
  return (
    <TextInput
      placeholderTextColor={t.inkSoft}
      multiline={multiline}
      textAlignVertical={multiline ? "top" : "center"}
      style={[
        {
          color: t.ink,
          backgroundColor: t.surface,
          borderWidth: 1,
          borderColor: t.line,
          borderRadius: radius.md,
          paddingHorizontal: space.lg,
          paddingVertical: space.md,
          fontSize: 16,
          fontFamily: fonts.ui,
          minHeight: multiline ? 120 : 46,
        },
        style,
      ]}
      {...rest}
    />
  );
}

export function Sheet({ visible, onClose, title, children }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <Pressable
        style={{ flex: 1, backgroundColor: t.scrim }}
        onPress={onClose}
      />
      <View
        style={{
          backgroundColor: t.surface,
          borderTopLeftRadius: radius.lg,
          borderTopRightRadius: radius.lg,
          paddingTop: space.md,
          paddingBottom: insets.bottom + space.lg,
          paddingHorizontal: space.lg,
          maxHeight: "85%",
        }}
      >
        <View
          style={{
            alignSelf: "center",
            width: 40,
            height: 4,
            borderRadius: 2,
            backgroundColor: t.line,
            marginBottom: space.md,
          }}
        />
        {title ? (
          <BText variant="title" style={{ marginBottom: space.md }}>
            {title}
          </BText>
        ) : null}
        {children}
      </View>
    </Modal>
  );
}

export { fonts };

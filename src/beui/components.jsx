import React, { useEffect, useId, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  Platform,
  Text,
  TextInput,
  View,
} from "react-native";
import Ionicons from "./Icon";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";
import { useReducedMotionPreference } from "../hooks/use-reduced-motion";
import { EASE_OUT, SPRING_PRESS } from "../styles/motion";
import { fonts, radius, space, useTheme } from "./theme";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

const VARIANTS = {
  display: {
    fontFamily: fonts.display,
    fontSize: 30,
    lineHeight: 38,
    fontWeight: "700",
    letterSpacing: -0.6,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 22,
    lineHeight: 30,
    fontWeight: "700",
    letterSpacing: -0.4,
  },
  heading: {
    fontFamily: fonts.heading,
    fontSize: 17,
    lineHeight: 24,
    fontWeight: "600",
    letterSpacing: -0.2,
  },
  body: {
    fontFamily: fonts.ui,
    fontSize: 16,
    lineHeight: 25,
    fontWeight: "400",
  },
  caption: {
    fontFamily: fonts.ui,
    fontSize: 13,
    lineHeight: 19,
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

export function InfoBox({ title, children, icon = "information-circle-outline", style }) {
  const t = useTheme();
  return (
    <View
      style={[
        {
          flexDirection: "row",
          alignItems: "flex-start",
          gap: space.sm,
          padding: space.md,
          borderRadius: radius.md,
          backgroundColor: t.accentSoft,
        },
        style,
      ]}
    >
      <Ionicons name={icon} size={18} color={t.accent} />
      <View style={{ flex: 1, gap: 2 }}>
        {title ? <BText variant="label" color={t.accent}>{title}</BText> : null}
        <BText variant="caption" style={{ color: t.ink }}>{children}</BText>
      </View>
    </View>
  );
}

// Reanimated-wrapped components ignore a function passed as `style`, so pressed state
// is tracked with useState and the style is always a plain array.
// variant: "plain" (no border) or "outline" (round, bordered). `size` is the glyph size.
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
  const reducedMotion = useReducedMotionPreference();
  const scale = useSharedValue(1);
  const [pressed, setPressed] = useState(false);
  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));
  const outline = variant === "outline";
  const bg = active
    ? outline
      ? t.accent
      : t.accentSoft
    : pressed
      ? t.surfaceAlt
      : outline
        ? t.surface
        : "transparent";

  return (
    <AnimatedPressable
      onPress={onPress}
      onPressIn={() => {
        setPressed(true);
        if (!reducedMotion && !disabled) scale.value = withSpring(0.9, SPRING_PRESS);
      }}
      onPressOut={() => {
        setPressed(false);
        if (!reducedMotion) scale.value = withSpring(1, SPRING_PRESS);
      }}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label || icon}
      accessibilityState={{ disabled: !!disabled, selected: !!active }}
      hitSlop={4}
      style={[
        {
          width: 44,
          height: 44,
          borderRadius: radius.pill,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: bg,
          borderWidth: outline ? 1 : 0,
          borderColor: active ? t.accent : t.line,
          opacity: disabled ? 0.35 : 1,
        },
        animStyle,
        style,
      ]}
    >
      <Ionicons
        name={icon}
        size={size}
        color={color || (active ? (outline ? t.onAccent : t.accent) : t.ink)}
      />
    </AnimatedPressable>
  );
}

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
  const reducedMotion = useReducedMotionPreference();
  const scale = useSharedValue(1);
  const [pressed, setPressed] = useState(false);
  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const solid = variant === "solid";
  const soft = variant === "soft";
  const outline = variant === "outline";
  const bg = solid ? t.accent : soft ? t.accentSoft : outline ? t.surface : "transparent";
  const fg = solid ? t.onAccent : outline ? t.ink : t.accent;
  const off = disabled || loading;
  return (
    <AnimatedPressable
      onPress={onPress}
      onPressIn={() => {
        setPressed(true);
        if (!reducedMotion && !off) scale.value = withSpring(0.96, SPRING_PRESS);
      }}
      onPressOut={() => {
        setPressed(false);
        if (!reducedMotion) scale.value = withSpring(1, SPRING_PRESS);
      }}
      disabled={off}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || label}
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      style={[
        {
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
          minHeight: small ? 40 : 48,
          paddingHorizontal: small ? 14 : 20,
          borderRadius: 12,
          backgroundColor: bg,
          borderWidth: outline ? 1 : 0,
          borderColor: t.line,
          opacity: disabled ? 0.4 : pressed ? 0.88 : 1,
        },
        animStyle,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon ? (
            <Ionicons name={icon} size={small ? 17 : 19} color={fg} />
          ) : null}
          <BText variant="label" color={fg} numberOfLines={1} style={{ flexShrink: 1 }}>
            {label}
          </BText>
        </>
      )}
    </AnimatedPressable>
  );
}

export function Chip({ label, selected, onPress, dot, style }) {
  const t = useTheme();
  const reducedMotion = useReducedMotionPreference();
  const scale = useSharedValue(1);
  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <AnimatedPressable
      onPress={onPress}
      onPressIn={() => {
        if (!reducedMotion) scale.value = withSpring(0.95, SPRING_PRESS);
      }}
      onPressOut={() => {
        if (!reducedMotion) scale.value = withSpring(1, SPRING_PRESS);
      }}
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
        animStyle,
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
    </AnimatedPressable>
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
  const reducedMotion = useReducedMotionPreference();
  const clamped = Math.max(0, Math.min(1, value));
  const progress = useSharedValue(clamped);

  useEffect(() => {
    progress.value = reducedMotion
      ? clamped
      : withTiming(clamped, { duration: 240, easing: EASE_OUT });
  }, [clamped, progress, reducedMotion]);

  const fillStyle = useAnimatedStyle(() => ({
    width: `${progress.value * 100}%`,
  }));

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
      <Animated.View
        style={[
          {
            height: 4,
            backgroundColor: t.accent,
          },
          fillStyle,
        ]}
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
  const reducedMotion = useReducedMotionPreference();
  const [mounted, setMounted] = useState(!!visible);
  const progress = useSharedValue(visible ? 1 : 0);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      progress.value = reducedMotion
        ? 1
        : withSpring(1, { stiffness: 360, damping: 34, mass: 0.75 });
      return undefined;
    }
    if (!mounted) return undefined;
    if (reducedMotion) {
      progress.value = 0;
      setMounted(false);
      return undefined;
    }
    progress.value = withTiming(0, { duration: 190, easing: EASE_OUT });
    const timer = setTimeout(() => setMounted(false), 195);
    return () => clearTimeout(timer);
  }, [visible, mounted, reducedMotion, progress]);

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
  }));

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - progress.value) * 320 }],
    opacity: 0.25 + 0.75 * progress.value,
  }));

  if (!mounted) return null;

  return (
    <Modal
      visible={mounted}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={{ flex: 1, justifyContent: "flex-end" }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <View style={{ flex: 1, justifyContent: "flex-end" }}>
          <Animated.View
            style={[
              {
                position: "absolute",
                top: 0,
                right: 0,
                bottom: 0,
                left: 0,
                backgroundColor: t.scrim,
              },
              backdropStyle,
            ]}
          >
            <Pressable style={{ flex: 1 }} onPress={onClose} />
          </Animated.View>
          <Animated.View
            style={[
              {
                backgroundColor: t.surface,
                borderTopLeftRadius: radius.lg,
                borderTopRightRadius: radius.lg,
                borderTopWidth: 1,
                borderColor: t.line,
                paddingTop: space.md,
                paddingBottom: insets.bottom + space.lg,
                paddingHorizontal: space.lg,
                maxHeight: "88%",
              },
              sheetStyle,
            ]}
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
          </Animated.View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export { fonts };

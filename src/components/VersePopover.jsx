import React, { useEffect, useState } from "react";
import { Pressable, Share, View, useWindowDimensions } from "react-native";
import * as Clipboard from "expo-clipboard";
import Animated, { FadeIn, ZoomIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "../beui/Icon";
import { HIGHLIGHTS, space, useTheme } from "../beui";
import { formatRef } from "../data/books";
import { useReducedMotionPreference } from "../hooks/use-reduced-motion";

const BUTTON = 44;

// The small dark toolbar that appears next to a tapped verse: highlight, note, bookmark,
// copy, share and a "more" button that opens the full action sheet.
export default function VersePopover({
  popover, // { book, chapter, verse, text, y } | null
  versionAbbr,
  highlight,
  bookmarked,
  onClose,
  onHighlight,
  onBookmark,
  onNote,
  onMore,
}) {
  const t = useTheme();
  const reduced = useReducedMotionPreference();
  const insets = useSafeAreaInsets();
  const { height, width } = useWindowDimensions();
  const [colors, setColors] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setColors(false);
    setCopied(false);
  }, [popover]);

  if (!popover) return null;

  const quote = `\u201C${popover.text}\u201D\n${formatRef(popover.book, popover.chapter, popover.verse)} (${versionAbbr})`;
  const above = popover.y - 72;
  const minTop = insets.top + 8;
  const top = above >= minTop ? above : Math.min(popover.y + 28, height - insets.bottom - 80);
  const bg = t.mode === "dark" ? "#2A3350" : "#101828";

  const action = (icon, label, onPress, active) => (
    <Pressable
      key={label}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => ({
        width: BUTTON,
        height: BUTTON,
        borderRadius: 12,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: pressed ? "rgba(255,255,255,0.14)" : "transparent",
      })}
    >
      <Ionicons name={icon} size={20} color={active ? "#F5B93A" : "#FFFFFF"} />
    </Pressable>
  );

  return (
    <View
      pointerEvents="box-none"
      style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, zIndex: 20, elevation: 20 }}
    >
      <Pressable
        accessibilityLabel="Close verse menu"
        accessibilityRole="button"
        onPress={onClose}
        style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
      />
      <Animated.View
        entering={reduced ? undefined : ZoomIn.duration(140)}
        style={{
          position: "absolute",
          top,
          alignSelf: "center",
          maxWidth: width - space.lg * 2,
          flexDirection: "row",
          alignItems: "center",
          padding: 4,
          gap: 2,
          borderRadius: 16,
          backgroundColor: bg,
          shadowColor: "#000",
          shadowOpacity: 0.3,
          shadowRadius: 16,
          shadowOffset: { width: 0, height: 8 },
          elevation: 12,
        }}
      >
        {colors ? (
          <Animated.View
            entering={reduced ? undefined : FadeIn.duration(120)}
            style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 4 }}
          >
            {HIGHLIGHTS.map((h) => {
              const selected = highlight === h.id;
              return (
                <Pressable
                  key={h.id}
                  onPress={() => onHighlight(selected ? null : h.id)}
                  accessibilityRole="button"
                  accessibilityLabel={`${h.id} highlight`}
                  accessibilityState={{ selected }}
                  style={{ width: 34, height: BUTTON, alignItems: "center", justifyContent: "center" }}
                >
                  <View
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: 12,
                      backgroundColor: h.color,
                      borderWidth: selected ? 2.5 : 0,
                      borderColor: "#FFFFFF",
                    }}
                  />
                </Pressable>
              );
            })}
            {highlight ? action("close", "Remove highlight", () => onHighlight(null)) : null}
          </Animated.View>
        ) : (
          <>
            {action("color-wand-outline", "Highlight", () => setColors(true), !!highlight)}
            {action("create-outline", "Add note", onNote)}
            {action(bookmarked ? "bookmark" : "bookmark-outline", bookmarked ? "Remove bookmark" : "Bookmark", onBookmark, bookmarked)}
            {action(
              copied ? "checkmark" : "copy-outline",
              copied ? "Copied" : "Copy verse",
              async () => {
                await Clipboard.setStringAsync(quote);
                setCopied(true);
              }
            )}
            {action("share-outline", "Share verse", () => Share.share({ message: quote }))}
            {action("ellipsis-horizontal", "More actions", onMore)}
          </>
        )}
      </Animated.View>
    </View>
  );
}
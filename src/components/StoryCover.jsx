import React, { useEffect, useState } from "react";
import { Image, StyleSheet, View } from "react-native";
import Ionicons from "../beui/Icon";
import { BText, fonts, space } from "../beui";

const ICONS = ["book-outline", "water-outline", "star-outline", "leaf-outline", "heart-outline", "sunny-outline", "boat-outline", "triangle-outline"];

function hash(value) {
  let result = 0;
  for (let i = 0; i < value.length; i += 1) result = (result * 31 + value.charCodeAt(i)) >>> 0;
  return result;
}

function hslToHex(hue, saturation, lightness) {
  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
  const section = hue / 60;
  const secondary = chroma * (1 - Math.abs((section % 2) - 1));
  const [red, green, blue] = section < 1
    ? [chroma, secondary, 0]
    : section < 2
      ? [secondary, chroma, 0]
      : section < 3
        ? [0, chroma, secondary]
        : section < 4
          ? [0, secondary, chroma]
          : section < 5
            ? [secondary, 0, chroma]
            : [chroma, 0, secondary];
  const offset = lightness - chroma / 2;
  return `#${[red, green, blue]
    .map((channel) => Math.round((channel + offset) * 255).toString(16).padStart(2, "0"))
    .join("")}`;
}

export default function StoryCover({
  story,
  aspectRatio = 1.7,
  compact = false,
  showTitle = true,
  thumbnail = null,
  fallbackSource = null,
}) {
  const [thumbnailFailed, setThumbnailFailed] = useState(false);
  const seed = hash(story.id);
  const hue = 190 + (seed % 170);
  const background = hslToHex(hue, 0.42, 0.22 + (Math.floor(seed / 360) % 4) * 0.02);
  const accent = "#F2C46D";
  const icon = ICONS[Math.floor(seed / 360) % ICONS.length];
  const hasRemoteThumbnail = !!thumbnail && !thumbnailFailed;
  const hasFallback = !!fallbackSource;

  useEffect(() => {
    setThumbnailFailed(false);
  }, [thumbnail]);

  return (
    <View
      style={{
        width: "100%",
        aspectRatio,
        overflow: "hidden",
        alignItems: showTitle ? "flex-start" : "center",
        justifyContent: showTitle ? "space-between" : "center",
        padding: compact ? space.md : space.lg,
        backgroundColor: background,
      }}
    >
      {hasRemoteThumbnail ? (
        <Image
          source={typeof thumbnail === "string" ? { uri: thumbnail } : thumbnail}
          resizeMode="cover"
          onError={() => setThumbnailFailed(true)}
          style={StyleSheet.absoluteFillObject}
        />
      ) : null}
      {!hasRemoteThumbnail && hasFallback ? (
        <Image
          source={fallbackSource}
          resizeMode="cover"
          style={StyleSheet.absoluteFillObject}
        />
      ) : null}
      {!hasRemoteThumbnail && !hasFallback ? (
        <>
          <View
            style={{
              position: "absolute",
              width: 150,
              height: 150,
              borderRadius: 75,
              right: -42,
              top: -64,
              backgroundColor: accent,
              opacity: 0.22,
            }}
          />
          <Ionicons name={icon} size={compact ? 24 : 34} color={accent} />
        </>
      ) : null}
      {showTitle ? (
        <BText
          numberOfLines={2}
          style={{
            maxWidth: "90%",
            color: "#FFFFFF",
            fontFamily: fonts.heading,
            fontSize: compact ? 14 : 21,
            lineHeight: compact ? 18 : 26,
            fontWeight: "600",
            textShadowColor: "rgba(0,0,0,0.28)",
            textShadowOffset: { width: 0, height: 1 },
            textShadowRadius: 4,
          }}
        >
          {story.title}
        </BText>
      ) : null}
    </View>
  );
}

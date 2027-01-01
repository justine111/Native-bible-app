import React, { useEffect, useState } from "react";
import { Image, StyleSheet, View } from "react-native";
import Ionicons from "../beui/Icon";
import { BText, fonts, radius, space } from "../beui";
import { cacheStoryThumbnail, getCachedStoryThumbnail } from "../services/storyThumbnails";

const ICONS = [
  "book-outline",
  "water-outline",
  "star-outline",
  "leaf-outline",
  "heart-outline",
  "sunny-outline",
  "boat-outline",
  "compass-outline",
];

function hashId(value = "") {
  let result = 0;
  for (let i = 0; i < value.length; i += 1) {
    result = (result * 31 + value.charCodeAt(i)) >>> 0;
  }
  return result;
}

export default function StoryCover({
  story,
  aspectRatio = 16 / 9,
  compact = false,
  showTitle = true,
  thumbnail = null,
  allowOnlineContent = true,
  fallbackSource = null,
  style,
}) {
  const [thumbFailed, setThumbFailed] = useState(false);
  const [fallbackFailed, setFallbackFailed] = useState(false);
  const [cachedThumbnail, setCachedThumbnail] = useState(null);
  const [thumbnailCacheResolved, setThumbnailCacheResolved] = useState(false);
  const thumbnailUri = typeof thumbnail === "string" ? thumbnail : null;

  useEffect(() => {
    setThumbFailed(false);
    setFallbackFailed(false);
    setCachedThumbnail(null);
    setThumbnailCacheResolved(false);

    if (!thumbnailUri) return undefined;
    let active = true;

    getCachedStoryThumbnail(thumbnailUri)
      .then((uri) => {
        if (active) {
          setCachedThumbnail(uri);
          if (uri) setThumbFailed(false);
          setThumbnailCacheResolved(true);
        }
      })
      .catch((error) => {
        if (active) setThumbnailCacheResolved(true);
        console.warn("Could not read the cached story thumbnail.", error);
      });

    if (allowOnlineContent) {
      cacheStoryThumbnail(thumbnailUri)
        .then((uri) => {
          if (active && uri) {
            setCachedThumbnail(uri);
            setThumbFailed(false);
          }
        })
        .catch((error) => {
          console.warn("Could not cache the story thumbnail for offline use.", error);
        });
    }

    return () => {
      active = false;
    };
  }, [thumbnailUri, fallbackSource, allowOnlineContent]);

  const seed = hashId(story?.id || "story");
  const icon = ICONS[seed % ICONS.length];

  const primarySource =
    thumbnail && !thumbFailed
      ? thumbnailUri
        ? cachedThumbnail
          ? { uri: cachedThumbnail }
          : allowOnlineContent && thumbnailCacheResolved
            ? { uri: thumbnailUri }
            : null
        : thumbnail
      : null;

  const activeSource =
    primarySource || (fallbackSource && !fallbackFailed ? fallbackSource : null);

  return (
    <View
      style={[
        {
          width: "100%",
          aspectRatio,
          overflow: "hidden",
          backgroundColor: "#0B152B",
          justifyContent: showTitle ? "flex-end" : "center",
          alignItems: showTitle ? "flex-start" : "center",
          padding: compact ? space.sm : space.lg,
        },
        style,
      ]}
    >
      {fallbackSource && !fallbackFailed ? (
        <Image
          source={fallbackSource}
          resizeMode="cover"
          onError={() => setFallbackFailed(true)}
          style={StyleSheet.absoluteFillObject}
        />
      ) : null}
      {primarySource ? (
        <Image
          source={primarySource}
          resizeMode="cover"
          onError={() => setThumbFailed(true)}
          style={StyleSheet.absoluteFillObject}
        />
      ) : null}
      {!activeSource ? (
        <View
          style={[
            StyleSheet.absoluteFillObject,
            {
              backgroundColor: "#0E1A33",
              alignItems: "center",
              justifyContent: "center",
            },
          ]}
        >
          <Ionicons name={icon} size={compact ? 24 : 36} color="#E5B85C" />
        </View>
      ) : null}

      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFillObject,
          {
            backgroundColor: showTitle ? "rgba(7, 16, 36, 0.45)" : "rgba(7, 16, 36, 0.12)",
          },
        ]}
      />

      {showTitle ? (
        <View style={{ gap: 4, maxWidth: "92%" }}>
          {!compact ? (
            <View
              style={{
                alignSelf: "flex-start",
                paddingHorizontal: 8,
                paddingVertical: 3,
                borderRadius: radius.pill,
                backgroundColor: "rgba(7, 16, 36, 0.65)",
              }}
            >
              <BText variant="caption" color="#E5B85C" style={{ fontSize: 11 }}>
                {story.testament === "NT" ? "New Testament" : "Old Testament"}
              </BText>
            </View>
          ) : null}
          <BText
            numberOfLines={2}
            style={{
              color: "#FFFFFF",
              fontFamily: fonts.heading,
              fontSize: compact ? 14 : 20,
              lineHeight: compact ? 18 : 25,
            }}
          >
            {story.title}
          </BText>
        </View>
      ) : null}
    </View>
  );
}
import React, { useState } from "react";
import { Image, Pressable, TextInput, View } from "react-native";
import Ionicons from "../beui/Icon";
import { BText, fonts, radius, space, useTheme } from "../beui";
import { AppAlert as Alert } from "../services/appDialog";
import ImageViewerModal from "./ImageViewerModal";

export default function RichEditorBox({
  value,
  onChangeText,
  images = [],
  onAddImage,
  onRemoveImage,
  onOpenVerseHelper,
  placeholder = "What would you like to say?",
  minHeight = 130,
}) {
  const t = useTheme();
  const [viewerImage, setViewerImage] = useState(null);

  const confirmRemove = (index) => {
    Alert.alert("Remove image?", "This image will be removed.", [
      { text: "Cancel", style: "cancel" },
      { text: "Remove", style: "destructive", onPress: () => onRemoveImage?.(index) },
    ]);
  };

  return (
    <View style={{ gap: space.sm }}>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={t.inkSoft}
        multiline
        textAlignVertical="top"
        style={{
          minHeight,
          color: t.ink,
          fontFamily: fonts.ui,
          fontSize: 16,
          lineHeight: 24,
          padding: space.md,
          borderRadius: radius.md,
          backgroundColor: t.surfaceAlt,
        }}
      />

      {onOpenVerseHelper || onAddImage ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
          {onOpenVerseHelper ? (
            <Pressable
              onPress={onOpenVerseHelper}
              style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 4 }}
            >
              <Ionicons name="book-outline" size={18} color={t.accent} />
              <BText variant="caption" color={t.accent}>Add verse</BText>
            </Pressable>
          ) : null}
          {onAddImage ? (
            <Pressable
              onPress={onAddImage}
              style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 4 }}
            >
              <Ionicons name="image-outline" size={18} color={t.ink} />
              <BText variant="caption">Add image</BText>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {images.length > 0 ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
          {images.map((img, i) => (
            <View
              key={img.uri || i}
              style={{
                width: 92,
                height: 92,
                borderRadius: radius.md,
                overflow: "hidden",
                borderWidth: 1,
                borderColor: t.line,
              }}
            >
              <Pressable onPress={() => setViewerImage(img)} style={{ flex: 1 }}>
                <Image source={{ uri: img.uri }} style={{ width: "100%", height: "100%" }} resizeMode="cover" />
              </Pressable>
              <Pressable
                onPress={() => confirmRemove(i)}
                hitSlop={6}
                style={{
                  position: "absolute",
                  top: 4,
                  right: 4,
                  width: 24,
                  height: 24,
                  borderRadius: 12,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: t.surface,
                }}
              >
                <Ionicons name="close" size={14} color={t.danger} />
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}

      <ImageViewerModal image={viewerImage} visible={!!viewerImage} onClose={() => setViewerImage(null)} />
    </View>
  );
}
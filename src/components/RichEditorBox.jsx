import React, { useEffect, useMemo, useRef, useState } from "react";
import { Alert, Image, Pressable, View } from "react-native";
import { actions, RichEditor, RichToolbar } from "react-native-pell-rich-editor";
import Ionicons from "../beui/Icon";
import { BText, IconButton, radius, space, useTheme } from "../beui";
import ImageViewerModal from "./ImageViewerModal";

function ToolAction({ icon, label, onPress, color, backgroundColor }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={{
        minWidth: 42,
        height: 38,
        paddingHorizontal: 10,
        borderRadius: radius.sm,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: backgroundColor || "transparent",
      }}
    >
      <Ionicons name={icon} size={18} color={color} />
    </Pressable>
  );
}

export default function RichEditorBox({
  value,
  onChangeText,
  images = [],
  onAddImage,
  onRemoveImage,
  onOpenVerseHelper,
  placeholder = "Start writing…",
  minHeight = 180,
  resetKey = 0,
}) {
  const t = useTheme();
  const editor = useRef(null);
  const lastResetKey = useRef(resetKey);
  const [editorHeight, setEditorHeight] = useState(minHeight);
  const [viewerImage, setViewerImage] = useState(null);

  // Keep the action list stable so the toolbar does not needlessly re-render.
  const textActions = useMemo(
    () => [
      actions.setBold,
      actions.setItalic,
      actions.setUnderline,
      actions.setStrikethrough,
      actions.heading1,
      actions.heading2,
      actions.heading3,
      actions.blockquote,
    ],
    []
  );

  const listActions = useMemo(
    () => [
      actions.insertBulletsList,
      actions.insertOrderedList,
      actions.alignLeft,
      actions.alignCenter,
      actions.alignRight,
      actions.undo,
      actions.redo,
    ],
    []
  );

  const editorStyle = useMemo(
    () => ({
      backgroundColor: t.surface,
      color: t.ink,
      caretColor: t.accent,
      placeholderColor: t.inkSoft,
      contentCSSText: `
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
        font-size: 16px;
        line-height: 1.75;
        padding: 12px 14px 24px;
        color: ${t.ink};
      `,
    }),
    [t.surface, t.ink, t.accent, t.inkSoft]
  );

  useEffect(() => {
    if (lastResetKey.current === resetKey) return;
    lastResetKey.current = resetKey;
    editor.current?.setContentHTML(value || "");
    setEditorHeight(minHeight);
  }, [resetKey, value, minHeight]);

  const handleChange = (html) => {
    onChangeText?.(html);
  };

  const handleRemoveImage = (index) => {
    Alert.alert("Remove image?", "This image will be removed from the note.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: () => onRemoveImage?.(index),
      },
    ]);
  };

  const imageRows = [];
  for (let index = 0; index < images.length; index += 2) {
    imageRows.push(images.slice(index, index + 2));
  }

  return (
    <View style={{ gap: space.xs }}>
      {/* Formatting panel */}
      <View
        style={{
          borderWidth: 1,
          borderColor: t.line,
          borderRadius: radius.md,
          backgroundColor: t.surface,
          overflow: "hidden",
        }}
      >
        <View
          style={{
            paddingHorizontal: space.md,
            paddingTop: space.sm,
            paddingBottom: 2,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <BText variant="caption" soft>
            FORMAT
          </BText>
          <BText variant="caption" soft>
            Select text to format
          </BText>
        </View>

        <View style={{ paddingHorizontal: space.xs }}>
          <RichToolbar
            editor={editor}
            actions={textActions}
            iconTint={t.inkSoft}
            selectedIconTint={t.accent}
            iconSize={19}
            style={{ backgroundColor: "transparent", height: 44 }}
            flatContainerStyle={{ paddingHorizontal: 0, gap: 2 }}
          />
        </View>

        <View style={{ height: 1, backgroundColor: t.line, marginHorizontal: space.sm }} />

        <View style={{ paddingHorizontal: space.xs }}>
          <RichToolbar
            editor={editor}
            actions={listActions}
            iconTint={t.inkSoft}
            selectedIconTint={t.accent}
            iconSize={19}
            style={{ backgroundColor: "transparent", height: 44 }}
            flatContainerStyle={{ paddingHorizontal: 0, gap: 2 }}
          />
        </View>
      </View>

      {/* Editor utilities */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          flexWrap: "wrap",
          gap: space.xs,
        }}
      >
        <ToolAction
          icon="image-outline"
          label="Add image"
          onPress={onAddImage}
          color={t.accent}
        />
        <Pressable
          onPress={onAddImage}
          accessibilityRole="button"
          accessibilityLabel="Attach an image"
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 4,
            paddingVertical: 8,
            paddingRight: space.sm,
          }}
        >
          <BText variant="caption" style={{ color: t.ink }}>
            Image
          </BText>
        </Pressable>

        <ToolAction
          icon="book-outline"
          label="Insert Bible verse"
          onPress={onOpenVerseHelper}
          color={t.accent}
        />
        <Pressable
          onPress={onOpenVerseHelper}
          accessibilityRole="button"
          accessibilityLabel="Open Bible verse helper"
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 4,
            paddingVertical: 8,
            paddingRight: space.sm,
          }}
        >
          <BText variant="caption" style={{ color: t.ink }}>
            Bible verse
          </BText>
        </Pressable>
      </View>

      {/* Writing surface */}
      <View
        style={{
          borderWidth: 1,
          borderColor: t.line,
          borderRadius: radius.md,
          overflow: "hidden",
          backgroundColor: t.surface,
        }}
      >
        <RichEditor
          ref={editor}
          initialContentHTML={value || ""}
          placeholder={placeholder}
          initialHeight={minHeight}
          onChange={handleChange}
          onHeightChange={(height) =>
            setEditorHeight(Math.max(minHeight, height))
          }
          editorStyle={editorStyle}
          style={{
            height: editorHeight,
            backgroundColor: t.surface,
          }}
        />
      </View>

      {/* Attached images */}
      {images.length > 0 ? (
        <View style={{ gap: space.sm, paddingTop: 6 }}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <BText variant="caption" soft>
              ATTACHMENTS
            </BText>
            <BText variant="caption" soft>
              {images.length} {images.length === 1 ? "image" : "images"}
            </BText>
          </View>

          {imageRows.map((row, rowIndex) => (
            <View
              key={row[0]?.uri || rowIndex}
              style={{ flexDirection: "row", gap: space.sm }}
            >
              {row.map((img, columnIndex) => {
                const imageIndex = rowIndex * 2 + columnIndex;

                return (
                  <View
                    key={img.uri || imageIndex}
                    style={{
                      flex: 1,
                      minWidth: 0,
                      borderRadius: radius.sm,
                      overflow: "hidden",
                      borderWidth: 1,
                      borderColor: t.line,
                      backgroundColor: t.surface,
                    }}
                  >
                    <Pressable
                      onPress={() => setViewerImage(img)}
                      accessibilityRole="button"
                      accessibilityLabel="View attached image"
                    >
                      <Image
                        source={{ uri: img.uri }}
                        style={{ width: "100%", aspectRatio: 1 }}
                        resizeMode="cover"
                      />
                    </Pressable>

                    <Pressable
                      onPress={() => handleRemoveImage(imageIndex)}
                      accessibilityRole="button"
                      accessibilityLabel="Remove attached image"
                      hitSlop={8}
                      style={{
                        position: "absolute",
                        top: 8,
                        right: 8,
                        width: 34,
                        height: 34,
                        borderRadius: radius.pill,
                        alignItems: "center",
                        justifyContent: "center",
                        backgroundColor: t.surface,
                        borderWidth: 1,
                        borderColor: t.line,
                      }}
                    >
                      <Ionicons
                        name="trash-outline"
                        size={16}
                        color={t.danger}
                      />
                    </Pressable>

                    {img.caption ? (
                      <BText
                        variant="caption"
                        soft
                        style={{ padding: space.sm }}
                      >
                        {img.caption}
                      </BText>
                    ) : null}
                  </View>
                );
              })}

              {row.length === 1 ? <View style={{ flex: 1 }} /> : null}
            </View>
          ))}
        </View>
      ) : null}

      <ImageViewerModal
        image={viewerImage}
        visible={!!viewerImage}
        onClose={() => setViewerImage(null)}
      />
    </View>
  );
}

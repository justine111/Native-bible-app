import React, { useEffect, useMemo, useRef, useState } from "react";
import { Image, Pressable, View } from "react-native";
import { actions, RichEditor, RichToolbar } from "react-native-pell-rich-editor";
import Ionicons from "../beui/Icon";
import { BText, IconButton, radius, space, useTheme } from "../beui";
import ImageViewerModal from "./ImageViewerModal";

export default function RichEditorBox({
  value,
  onChangeText,
  images = [],
  onAddImage,
  onRemoveImage,
  onOpenVerseHelper,
  placeholder = "Start writing…",
  minHeight = 150,
  resetKey = 0,
}) {
  const t = useTheme();
  const editor = useRef(null);
  const lastResetKey = useRef(resetKey);
  const [editorHeight, setEditorHeight] = useState(minHeight);
  const [viewerImage, setViewerImage] = useState(null);
  const toolbarActions = useMemo(
    () => [
      actions.setBold,
      actions.setItalic,
      actions.setUnderline,
      actions.insertBulletsList,
      actions.insertOrderedList,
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
      contentCSSText: "font-size: 16px; line-height: 1.6; padding: 8px 10px;",
    }),
    [t.surface, t.ink, t.accent, t.inkSoft]
  );

  useEffect(() => {
    if (lastResetKey.current === resetKey) return;
    lastResetKey.current = resetKey;
    editor.current?.setContentHTML(value || "");
  }, [resetKey, value]);

  const handleChange = (html) => {
    onChangeText(html);
  };

  const imageRows = [];
  for (let index = 0; index < images.length; index += 2) {
    imageRows.push(images.slice(index, index + 2));
  }

  return (
    <View style={{ gap: space.sm }}>
      <RichToolbar
        editor={editor}
        actions={toolbarActions}
        iconTint={t.inkSoft}
        selectedIconTint={t.accent}
        iconSize={20}
        flatContainerStyle={{ paddingHorizontal: 0 }}
      />
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
        <IconButton icon="image-outline" label="Add image" size={18} onPress={onAddImage} />
        <IconButton icon="search-outline" label="Verse helper" size={18} onPress={onOpenVerseHelper} />
      </View>
      <RichEditor
        ref={editor}
        initialContentHTML={value || ""}
        placeholder={placeholder}
        initialHeight={minHeight}
        onChange={handleChange}
        onHeightChange={(height) => setEditorHeight(Math.max(minHeight, height))}
        editorStyle={editorStyle}
        style={{ height: editorHeight, borderRadius: radius.md, overflow: "hidden" }}
      />

      {imageRows.map((row, rowIndex) => (
        <View key={row[0]?.uri || rowIndex} style={{ flexDirection: "row", gap: space.sm }}>
          {row.map((img, columnIndex) => {
            const imageIndex = rowIndex * 2 + columnIndex;
            return (
              <View
                key={img.uri || imageIndex}
                style={{
                  flex: 1,
                  minWidth: 0,
                  borderRadius: radius.md,
                  overflow: "hidden",
                  borderWidth: 1,
                  borderColor: t.line,
                }}
              >
                <Pressable
                  onPress={() => setViewerImage(img)}
                  accessibilityRole="button"
                  accessibilityLabel="View image full screen"
                >
                  <Image source={{ uri: img.uri }} style={{ width: "100%", aspectRatio: 1 }} resizeMode="cover" />
                </Pressable>
                <Pressable
                  onPress={() => onRemoveImage(imageIndex)}
                  style={{
                    position: "absolute",
                    top: 8,
                    right: 8,
                    backgroundColor: t.surface,
                    borderRadius: radius.pill,
                    padding: 6,
                  }}
                >
                  <Ionicons name="trash-outline" size={16} color={t.danger} />
                </Pressable>
                {img.caption ? <BText variant="caption" soft style={{ padding: space.sm }}>{img.caption}</BText> : null}
              </View>
            );
          })}
          {row.length === 1 ? <View style={{ flex: 1 }} /> : null}
        </View>
      ))}
      <ImageViewerModal
        image={viewerImage}
        visible={!!viewerImage}
        onClose={() => setViewerImage(null)}
      />
    </View>
  );
}
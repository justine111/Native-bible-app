import React, { useCallback, useEffect, useRef, useState } from "react";
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from "react-native";
import Ionicons from "../beui/Icon";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  BText,
  Button,
  Field,
  HIGHLIGHTS,
  IconButton,
  Screen,
  Sheet,
  fonts,
  radius,
  space,
  useTheme,
} from "../beui";
import { formatRef } from "../data/books";
import { deleteNote, getNote, getVerseText, saveNote } from "../db/queries";
import { useSettings } from "../store/settings";
import {
  escapeHtmlText,
  htmlToPlainText,
  parseNoteBody,
  parseTags,
  serializeNoteBody,
  tagsToString,
  toEditorHtml,
} from "../utils/noteText";
import { parseReference } from "../utils/reference";
import RichEditorBox from "../components/RichEditorBox";
import VerseHelperSheet from "../components/VerseHelperSheet";
import { deleteJournalImages, pickJournalImage, removedJournalImages } from "../services/journalImages";

const NOTE_COLORS = ["gold", "sage", "rose", "sky", "lavender", "mint"];

export default function NoteEditorScreen({ navigation, route }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const params = route.params || {};
  const id = params.id || null;
  const version = useSettings((s) => s.version);
  const textVersion = version;

  const [title, setTitle] = useState(params.title || "");
  const [text, setText] = useState("");
  const [editorResetKey, setEditorResetKey] = useState(0);
  const [todos, setTodos] = useState([]);
  const [images, setImages] = useState([]);
  const [speaker, setSpeaker] = useState("");
  const [tags, setTags] = useState([]);
  const [tagInput, setTagInput] = useState("");
  const [color, setColor] = useState("");
  const [pinned, setPinned] = useState(false);
  const [ref, setRef] = useState(
    params.book ? { book: params.book, chapter: params.chapter, verse: params.verse || 1 } : null
  );
  const [refText, setRefText] = useState("");
  const [updatedAt, setUpdatedAt] = useState(null);
  const [focusTodo, setFocusTodo] = useState(null);
  const [linkSheet, setLinkSheet] = useState(false);
  const [verseHelperOpen, setVerseHelperOpen] = useState(false);
  const [verseHelperTarget, setVerseHelperTarget] = useState("link"); // "link" | "insert"
  const [refInput, setRefInput] = useState("");
  const [refError, setRefError] = useState("");
  const tagRef = useRef(null);
  const closing = useRef(false);
  const savedImages = useRef([]);

  const latest = useRef({});
  latest.current = { id, title, text, todos, images, speaker, tags, tagInput, color, pinned, ref };

  useEffect(() => {
    if (!id) return undefined;
    let alive = true;
    getNote(id).then((note) => {
      if (!alive || !note) return;
      const parsed = parseNoteBody(note.body);
      setTitle(note.title);
      setText(toEditorHtml(parsed.text));
      setEditorResetKey((key) => key + 1);
      setTodos(parsed.todos);
      const noteImages = Array.isArray(note.images) ? note.images : [];
      setImages(noteImages);
      savedImages.current = noteImages;
      setSpeaker(note.speaker || "");
      setTags(parseTags(note.tags));
      setColor(note.color || "");
      setPinned(!!note.pinned);
      setUpdatedAt(note.updated_at);
      if (note.book) setRef({ book: note.book, chapter: note.chapter, verse: note.verse || 1 });
    });
    return () => {
      alive = false;
    };
  }, [id]);

  useEffect(() => {
    if (!ref) {
      setRefText("");
      return undefined;
    }
    let alive = true;
    getVerseText(textVersion, ref.book, ref.chapter, ref.verse)
      .then((value) => alive && setRefText(value))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [ref, textVersion]);

  const persist = useCallback(async () => {
    const s = latest.current;
    const allTags = tagsToString([...s.tags, s.tagInput]);
    const body = serializeNoteBody(s.text, s.todos);
    if (!s.title.trim() && !htmlToPlainText(body) && !s.images.length && !s.ref && !s.speaker.trim()) return;
    await saveNote({
      id: s.id,
      title: s.title.trim(),
      body,
      images: s.images,
      speaker: s.speaker.trim(),
      book: s.ref ? s.ref.book : null,
      chapter: s.ref ? s.ref.chapter : null,
      verse: s.ref ? s.ref.verse : null,
      tags: allTags,
      pinned: s.pinned,
      color: s.color,
    });
    try {
      await deleteJournalImages(removedJournalImages(savedImages.current, s.images));
    } catch (error) {
      Alert.alert("Note saved", `Some removed images could not be deleted: ${error.message || error}`);
    }
    savedImages.current = s.images;
  }, []);

  useEffect(
    () =>
      navigation.addListener("beforeRemove", (event) => {
        if (closing.current) return;
        event.preventDefault();
        closing.current = true;
        persist()
          .catch((error) => Alert.alert("Could not save note", String(error.message || error)))
          .finally(() => navigation.dispatch(event.data.action));
      }),
    [navigation, persist]
  );

  const commitTag = (value) => {
    const next = parseTags(value);
    if (next.length) setTags((current) => parseTags([...current, ...next]));
    setTagInput("");
  };

  const updateTodo = (index, patch) =>
    setTodos((list) => list.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  const addTodo = (at) => {
    setTodos((list) => {
      const next = [...list];
      next.splice(at, 0, { text: "", checked: false });
      return next;
    });
    setFocusTodo(at);
  };
  const removeTodo = (index) => setTodos((list) => list.filter((_, i) => i !== index));

  const handleAddImage = async () => {
    try {
      const img = await pickJournalImage();
      if (img) setImages((list) => [...list, img]);
    } catch (error) {
      Alert.alert("Could not add image", String(error.message || error));
    }
  };

  const handleRemoveImage = (index) => setImages((list) => list.filter((_, i) => i !== index));

  const handleSelectVerseHelper = (item) => {
    if (verseHelperTarget === "insert") {
      const reference = escapeHtmlText(formatRef(item.book, item.chapter, item.verse));
      const quote = `<blockquote><p><strong>${reference}</strong>${item.text ? ` — ${escapeHtmlText(item.text)}` : ""}</p></blockquote>`;
      setText((prev) => `${toEditorHtml(prev)}${prev ? "<br>" : ""}${quote}`);
      setEditorResetKey((key) => key + 1);
    } else {
      setRef({ book: item.book, chapter: item.chapter, verse: item.verse || 1 });
      if (item.text) setRefText(item.text);
    }
  };

  const linkVerse = () => {
    const parsed = parseReference(refInput);
    if (!parsed) {
      setRefError("Enter a reference such as John 3:16 or Psalm 23.");
      return;
    }
    setRef({ book: parsed.book, chapter: parsed.chapter, verse: parsed.verse || 1 });
    setLinkSheet(false);
    setRefInput("");
    setRefError("");
  };

  const confirmDelete = () =>
    Alert.alert("Delete note?", "This cannot be undone.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          closing.current = true;
          try {
            await deleteNote(id);
            try {
              await deleteJournalImages([...savedImages.current, ...images]);
            } catch (error) {
              Alert.alert("Note deleted", `Attached files could not be removed: ${error.message || error}`);
            }
            navigation.goBack();
          } catch (error) {
            Alert.alert("Could not delete note", String(error.message || error));
          }
        },
      },
    ]);

  const ToolbarButton = ({ icon, label, onPress, active }) => (
    <IconButton icon={icon} label={label} onPress={onPress} active={active} size={22} />
  );

  return (
    <Screen>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: space.sm, gap: 2 }}>
          <IconButton icon="chevron-back" label="Save and close" onPress={() => navigation.goBack()} />
          <BText variant="caption" soft style={{ flex: 1, textAlign: "center" }}>
            {updatedAt
              ? new Date(updatedAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })
              : "New note"}
          </BText>
          <IconButton
            icon={pinned ? "pin" : "pin-outline"}
            label={pinned ? "Unpin note" : "Pin note"}
            active={pinned}
            onPress={() => setPinned((v) => !v)}
          />
          {id ? <IconButton icon="trash-outline" label="Delete note" onPress={confirmDelete} /> : null}
          <Button small label="Done" onPress={() => navigation.goBack()} />
        </View>

        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: space.lg, paddingBottom: space.xxl, gap: space.md }}
        >
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="Title"
            placeholderTextColor={t.inkSoft}
            accessibilityLabel="Note title"
            multiline
            style={{ color: t.ink, fontFamily: fonts.heading, fontSize: 30, lineHeight: 38, paddingVertical: 0 }}
          />

          <TextInput
            value={speaker}
            onChangeText={setSpeaker}
            placeholder="Speaker / study source (optional)"
            placeholderTextColor={t.inkSoft}
            style={{
              color: t.inkSoft,
              fontFamily: fonts.ui,
              fontSize: 13,
              paddingVertical: 6,
              paddingHorizontal: 10,
              borderRadius: radius.sm,
              backgroundColor: t.surface,
              borderWidth: 1,
              borderColor: t.line,
            }}
          />

          <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: space.xs }}>
            {tags.map((tag) => (
              <Pressable
                key={tag}
                onPress={() => setTags((list) => list.filter((x) => x !== tag))}
                accessibilityRole="button"
                accessibilityLabel={`Remove tag ${tag}`}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 4,
                  height: 32,
                  paddingHorizontal: 12,
                  borderRadius: radius.pill,
                  backgroundColor: t.accentSoft,
                }}
              >
                <BText variant="caption" color={t.accent} style={{ fontWeight: "700" }}>
                  #{tag}
                </BText>
                <Ionicons name="close" size={14} color={t.accent} />
              </Pressable>
            ))}
            <TextInput
              ref={tagRef}
              value={tagInput}
              onChangeText={(value) => {
                if (/[\s,]$/.test(value)) commitTag(value);
                else setTagInput(value);
              }}
              onSubmitEditing={() => commitTag(tagInput)}
              placeholder="+ tag"
              placeholderTextColor={t.inkSoft}
              accessibilityLabel="Add a tag"
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="done"
              style={{ minWidth: 70, height: 44, color: t.ink, fontFamily: fonts.ui, fontSize: 14 }}
            />
          </View>

          <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
            {["", ...NOTE_COLORS].map((id2) => {
              const swatch = HIGHLIGHTS.find((h) => h.id === id2);
              const selected = color === id2;
              return (
                <Pressable
                  key={id2 || "none"}
                  onPress={() => setColor(id2)}
                  accessibilityRole="button"
                  accessibilityLabel={id2 ? `${id2} note color` : "No note color"}
                  accessibilityState={{ selected }}
                  hitSlop={5}
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 17,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: swatch ? swatch.color : t.surface,
                    borderWidth: selected ? 2.5 : 1,
                    borderColor: selected ? t.ink : t.line,
                  }}
                >
                  {!swatch ? <Ionicons name="ban-outline" size={16} color={t.inkSoft} /> : null}
                </Pressable>
              );
            })}
          </View>

          {ref ? (
            <View
              style={{
                borderRadius: radius.md,
                backgroundColor: t.accentSoft,
                borderLeftWidth: 4,
                borderLeftColor: t.accent,
                padding: space.md,
                gap: 6,
              }}
            >
              <BText numberOfLines={4} style={{ fontFamily: fonts.scripture, fontSize: 15, lineHeight: 23, color: t.ink }}>
                {refText || "Loading verse\u2026"}
              </BText>
              <View style={{ flexDirection: "row", alignItems: "center" }}>
                <BText variant="label" color={t.accent} style={{ flex: 1 }}>
                  {formatRef(ref.book, ref.chapter, ref.verse)}
                </BText>
                <Button
                  small
                  variant="ghost"
                  label="Change"
                  onPress={() => {
                    setVerseHelperTarget("link");
                    setVerseHelperOpen(true);
                  }}
                />
                <IconButton icon="close" label="Remove linked verse" size={18} onPress={() => setRef(null)} />
              </View>
            </View>
          ) : null}

          <RichEditorBox
            value={text}
            resetKey={editorResetKey}
            onChangeText={setText}
            images={images}
            onAddImage={handleAddImage}
            onRemoveImage={handleRemoveImage}
            onOpenVerseHelper={() => {
              setVerseHelperTarget("insert");
              setVerseHelperOpen(true);
            }}
            placeholder="Start writing…"
            minHeight={150}
          />

          {todos.length ? (
            <View style={{ gap: 2 }}>
              {todos.map((todo, i) => (
                <View key={i} style={{ flexDirection: "row", alignItems: "center" }}>
                  <Pressable
                    onPress={() => updateTodo(i, { checked: !todo.checked })}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: todo.checked }}
                    accessibilityLabel={`Item ${i + 1}`}
                    style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}
                  >
                    <View
                      style={{
                        width: 24,
                        height: 24,
                        borderRadius: 8,
                        borderWidth: 1.5,
                        borderColor: todo.checked ? t.accent : t.inkSoft,
                        backgroundColor: todo.checked ? t.accent : "transparent",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      {todo.checked ? <Ionicons name="checkmark" size={16} color={t.onAccent} /> : null}
                    </View>
                  </Pressable>
                  <TextInput
                    value={todo.text}
                    onChangeText={(value) => updateTodo(i, { text: value })}
                    onSubmitEditing={() => addTodo(i + 1)}
                    blurOnSubmit={false}
                    autoFocus={focusTodo === i}
                    placeholder="List item"
                    placeholderTextColor={t.inkSoft}
                    returnKeyType="next"
                    style={{
                      flex: 1,
                      color: t.ink,
                      fontFamily: fonts.ui,
                      fontSize: 16,
                      paddingVertical: 10,
                      textDecorationLine: todo.checked ? "line-through" : "none",
                      opacity: todo.checked ? 0.55 : 1,
                    }}
                  />
                  <IconButton icon="close" label={`Remove item ${i + 1}`} size={18} onPress={() => removeTodo(i)} />
                </View>
              ))}
              <View style={{ alignItems: "flex-start" }}>
                <Button small variant="ghost" icon="add" label="Add item" onPress={() => addTodo(todos.length)} />
              </View>
            </View>
          ) : null}
        </ScrollView>

        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-around",
            paddingTop: space.xs,
            paddingBottom: Math.max(insets.bottom, space.xs),
            backgroundColor: t.surface,
            borderTopWidth: 1,
            borderTopColor: t.line,
          }}
        >
          <ToolbarButton
            icon="checkbox-outline"
            label="Add checklist"
            onPress={() => (todos.length ? addTodo(todos.length) : addTodo(0))}
          />
          <ToolbarButton icon="image-outline" label="Add image" onPress={handleAddImage} />
          <ToolbarButton
            icon="book-outline"
            label="Link a verse"
            active={!!ref}
            onPress={() => {
              setVerseHelperTarget("link");
              setVerseHelperOpen(true);
            }}
          />
          <ToolbarButton icon="pricetag-outline" label="Add tag" onPress={() => tagRef.current && tagRef.current.focus()} />
        </View>
      </KeyboardAvoidingView>

      <VerseHelperSheet
        visible={verseHelperOpen}
        version={textVersion}
        onClose={() => setVerseHelperOpen(false)}
        onSelectVerse={handleSelectVerseHelper}
      />

      <Sheet visible={linkSheet} onClose={() => setLinkSheet(false)} title="Link a verse">
        <Field
          placeholder="John 3:16"
          value={refInput}
          onChangeText={(v) => {
            setRefInput(v);
            setRefError("");
          }}
          autoCapitalize="none"
          autoCorrect={false}
          onSubmitEditing={linkVerse}
        />
        {refError ? (
          <BText variant="caption" color={t.danger} style={{ marginTop: space.sm }}>
            {refError}
          </BText>
        ) : null}
        <Button label="Link verse" onPress={linkVerse} style={{ marginTop: space.lg }} />
      </Sheet>
    </Screen>
  );
}
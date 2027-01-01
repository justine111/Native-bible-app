import React, { useCallback, useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "../beui/Icon";
import { BText, Button, HIGHLIGHTS, IconButton, Screen, fonts, radius, space, useTheme } from "../beui";
import { formatRef } from "../data/books";
import { deleteNote, getNote, getReferencePassage, saveNote } from "../db/queries";
import { useSettings } from "../store/settings";
import { htmlToPlainText, parseNoteBody, parseTags, serializeNoteBody, tagsToString, toEditorHtml } from "../utils/noteText";
import RichEditorBox from "../components/RichEditorBox";
import VerseHelperSheet from "../components/VerseHelperSheet";
import { deleteJournalImages, pickJournalImage, removedJournalImages } from "../services/journalImages";
import { AppAlert as Alert } from "../services/appDialog";

const NOTE_COLORS = ["gold", "sage", "rose", "sky", "lavender", "mint"];

export default function NoteEditorScreen({ navigation, route }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const params = route.params || {};
  const id = params.id || null;
  const version = useSettings((s) => s.version);

  const [title, setTitle] = useState(params.title || "");
  const [text, setText] = useState("");
  const [todos, setTodos] = useState([]);
  const [images, setImages] = useState([]);
  const [speaker, setSpeaker] = useState("");
  const [tags, setTags] = useState([]);
  const [tagInput, setTagInput] = useState("");
  const [color, setColor] = useState("");
  const [pinned, setPinned] = useState(false);
  const [ref, setRef] = useState(
    params.book ? { book: params.book, chapter: params.chapter, verse: params.verse ?? null, endVerse: params.endVerse ?? null } : null
  );
  const [refText, setRefText] = useState("");
  const [updatedAt, setUpdatedAt] = useState(null);
  const [focusTodo, setFocusTodo] = useState(null);
  const [verseHelperOpen, setVerseHelperOpen] = useState(false);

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
      const noteImages = Array.isArray(note.images) ? note.images : [];
      setTitle(note.title);
      setText(toEditorHtml(parsed.text));
      setTodos(parsed.todos);
      setImages(noteImages);
      savedImages.current = noteImages;
      setSpeaker(note.speaker || "");
      setTags(parseTags(note.tags));
      setColor(note.color || "");
      setPinned(!!note.pinned);
      setUpdatedAt(note.updated_at);
      if (note.book) setRef({ book: note.book, chapter: note.chapter, verse: note.verse ?? null, endVerse: note.end_verse ?? null });
    });
    return () => { alive = false; };
  }, [id]);

  useEffect(() => {
    if (!ref) return setRefText("");
    let alive = true;
    getReferencePassage(version, ref)
      .then((v) => alive && setRefText(v?.text || ""))
      .catch(() => {});
    return () => { alive = false; };
  }, [ref, version]);

  const persist = useCallback(async () => {
    const s = latest.current;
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
      endVerse: s.ref ? s.ref.endVerse : null,
      tags: tagsToString([...s.tags, s.tagInput]),
      pinned: s.pinned,
      color: s.color,
    });
    await deleteJournalImages(removedJournalImages(savedImages.current, s.images)).catch(() => {});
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
    if (next.length) setTags((cur) => parseTags([...cur, ...next]));
    setTagInput("");
  };

  const addTodo = (at) => {
    setTodos((list) => {
      const next = [...list];
      next.splice(at, 0, { text: "", checked: false });
      return next;
    });
    setFocusTodo(at);
  };

  const handleAddImage = async () => {
    try {
      const img = await pickJournalImage();
      if (img) setImages((list) => [...list, img]);
    } catch (e) {
      Alert.alert("Could not add image", String(e.message || e));
    }
  };

  const confirmDelete = () =>
    Alert.alert("Delete note?", "This cannot be undone.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          closing.current = true;
          await deleteNote(id);
          await deleteJournalImages([...savedImages.current, ...images]).catch(() => {});
          navigation.goBack();
        },
      },
    ]);

  return (
    <Screen>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: space.sm, gap: 2 }}>
          <IconButton icon="chevron-back" label="Back" onPress={() => navigation.goBack()} />
          <BText variant="caption" soft style={{ flex: 1, textAlign: "center" }}>
            {updatedAt ? new Date(updatedAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "New note"}
          </BText>
          <IconButton icon={pinned ? "pin" : "pin-outline"} label="Pin" active={pinned} onPress={() => setPinned((v) => !v)} />
          {id ? <IconButton icon="trash-outline" label="Delete" onPress={confirmDelete} /> : null}
          <Button small label="Done" onPress={() => navigation.goBack()} />
        </View>

        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: space.lg, paddingBottom: space.xxl, gap: space.md }}>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="Title"
            placeholderTextColor={t.inkSoft}
            multiline
            style={{ color: t.ink, fontFamily: fonts.heading, fontSize: 28, lineHeight: 36 }}
          />

          <TextInput
            value={speaker}
            onChangeText={setSpeaker}
            placeholder="Speaker or study source (optional)"
            placeholderTextColor={t.inkSoft}
            style={{
              color: t.inkSoft,
              fontFamily: fonts.ui,
              fontSize: 13,
              paddingVertical: 8,
              paddingHorizontal: 12,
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
                style={{ flexDirection: "row", alignItems: "center", gap: 4, height: 30, paddingHorizontal: 12, borderRadius: radius.pill, backgroundColor: t.accentSoft }}
              >
                <BText variant="caption" color={t.accent}>#{tag}</BText>
                <Ionicons name="close" size={13} color={t.accent} />
              </Pressable>
            ))}
            <TextInput
              ref={tagRef}
              value={tagInput}
              onChangeText={(v) => (/[\s,]$/.test(v) ? commitTag(v) : setTagInput(v))}
              onSubmitEditing={() => commitTag(tagInput)}
              placeholder="+ tag"
              placeholderTextColor={t.inkSoft}
              autoCapitalize="none"
              style={{ minWidth: 68, height: 38, color: t.ink, fontFamily: fonts.ui, fontSize: 14 }}
            />
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
            {["", ...NOTE_COLORS].map((id2) => {
              const swatch = HIGHLIGHTS.find((h) => h.id === id2);
              const selected = color === id2;
              return (
                <Pressable
                  key={id2 || "none"}
                  onPress={() => setColor(id2)}
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 16,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: swatch ? swatch.color : t.surface,
                    borderWidth: selected ? 2.5 : 1,
                    borderColor: selected ? t.ink : t.line,
                  }}
                >
                  {!swatch ? <Ionicons name="ban-outline" size={15} color={t.inkSoft} /> : null}
                </Pressable>
              );
            })}
          </ScrollView>

          {ref ? (
            <View style={{ borderRadius: radius.md, backgroundColor: t.accentSoft, borderLeftWidth: 3, borderLeftColor: t.accent, padding: space.md, gap: 6 }}>
              <View style={{ flexDirection: "row", alignItems: "center" }}>
                <BText variant="label" color={t.accent} style={{ flex: 1 }}>
                  {formatRef(ref.book, ref.chapter, ref.verse, ref.endVerse)}
                </BText>
                <Button small variant="ghost" label="Change" onPress={() => setVerseHelperOpen(true)} />
                <IconButton icon="close" label="Remove" size={18} onPress={() => setRef(null)} />
              </View>
              {refText ? <BText style={{ fontFamily: fonts.scripture, fontSize: 15, lineHeight: 23, color: t.ink }}>{refText}</BText> : null}
            </View>
          ) : null}

          <RichEditorBox
            value={text}
            onChangeText={setText}
            images={images}
            onAddImage={handleAddImage}
            onRemoveImage={(i) => setImages((list) => list.filter((_, idx) => idx !== i))}
            placeholder="Start writing…"
            minHeight={150}
          />

          {todos.length ? (
            <View style={{ gap: 2 }}>
              {todos.map((todo, i) => (
                <View key={i} style={{ flexDirection: "row", alignItems: "center" }}>
                  <Pressable
                    onPress={() => setTodos((list) => list.map((item, idx) => (idx === i ? { ...item, checked: !item.checked } : item)))}
                    style={{ width: 42, height: 42, alignItems: "center", justifyContent: "center" }}
                  >
                    <View
                      style={{
                        width: 22,
                        height: 22,
                        borderRadius: 7,
                        borderWidth: 1.5,
                        borderColor: todo.checked ? t.accent : t.inkSoft,
                        backgroundColor: todo.checked ? t.accent : "transparent",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      {todo.checked ? <Ionicons name="checkmark" size={14} color={t.onAccent} /> : null}
                    </View>
                  </Pressable>
                  <TextInput
                    value={todo.text}
                    onChangeText={(value) => setTodos((list) => list.map((item, idx) => (idx === i ? { ...item, text: value } : item)))}
                    onSubmitEditing={() => addTodo(i + 1)}
                    blurOnSubmit={false}
                    autoFocus={focusTodo === i}
                    placeholder="List item"
                    placeholderTextColor={t.inkSoft}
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
                  <IconButton icon="close" label="Remove" size={18} onPress={() => setTodos((list) => list.filter((_, idx) => idx !== i))} />
                </View>
              ))}
              <Button small variant="ghost" icon="add" label="Add item" onPress={() => addTodo(todos.length)} />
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
          <IconButton icon="checkbox-outline" label="Checklist" size={22} onPress={() => addTodo(todos.length)} />
          <IconButton icon="image-outline" label="Image" size={22} onPress={handleAddImage} />
          <IconButton icon="book-outline" label="Verse" size={22} active={!!ref} onPress={() => setVerseHelperOpen(true)} />
          <IconButton icon="pricetag-outline" label="Tag" size={22} onPress={() => tagRef.current?.focus()} />
        </View>
      </KeyboardAvoidingView>

      <VerseHelperSheet
        visible={verseHelperOpen}
        version={version}
        onClose={() => setVerseHelperOpen(false)}
        onSelectVerse={(item) => {
          setRef({ book: item.book, chapter: item.chapter, verse: item.verse, endVerse: item.endVerse });
          if (item.text) setRefText(item.text);
        }}
      />
    </Screen>
  );
}
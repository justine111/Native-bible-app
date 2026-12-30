import React, { useEffect, useMemo, useRef, useState } from "react";
import { Alert, Pressable, TextInput, View } from "react-native";
import Ionicons from "../beui/Icon";
import { BText, Field, IconButton, Sheet, space, useTheme } from "../beui";
import { Button } from "./vui";
import { formatRef } from "../data/books";
import { deleteNote, saveNote } from "../db/queries";
import { useSettings } from "../store/settings";
import VerseHelperSheet from "../components/VerseHelperSheet";
import RichEditorBox from "../components/RichEditorBox";
import { deleteJournalImages, pickJournalImage, removedJournalImages } from "../services/journalImages";
import { escapeHtmlText, htmlToPlainText, parseNoteBody, serializeNoteBody, toEditorHtml } from "../utils/noteText";

let todoId = 0;
const newTodo = (text = "", checked = false) => ({ id: `t${++todoId}`, text, checked });

function Chip({ icon, label, onPress, onClear, active }) {
  const t = useTheme();
  return (
    <View style={{
      flexDirection: "row", alignItems: "center", gap: 7,
      paddingHorizontal: 12, paddingVertical: 9, borderRadius: 999,
      borderWidth: 1, borderColor: active ? t.accent : t.inkSoft,
      backgroundColor: active ? `${t.accent}18` : "transparent",
    }}>
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label}
        style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
        <Ionicons name={icon} size={16} color={active ? t.accent : t.inkSoft} />
        <BText variant="caption" style={{ color: active ? t.accent : t.ink }}>{label}</BText>
      </Pressable>
      {onClear ? (
        <Pressable onPress={onClear} hitSlop={10} accessibilityLabel={`Remove ${label}`}>
          <Ionicons name="close" size={14} color={t.inkSoft} />
        </Pressable>
      ) : null}
    </View>
  );
}

function SectionHeading({ icon, title, detail, action }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: space.sm }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flex: 1 }}>
        <Ionicons name={icon} size={17} color={t.accent} />
        <BText>{title}</BText>
        {detail ? <BText variant="caption" soft>{detail}</BText> : null}
      </View>
      {action || null}
    </View>
  );
}

export default function NoteEditorSheet({ visible, note, onClose, onSaved }) {
  const t = useTheme();
  const version = useSettings((s) => s.version);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [editorResetKey, setEditorResetKey] = useState(0);
  const [todos, setTodos] = useState([]);
  const [images, setImages] = useState([]);
  const [speaker, setSpeaker] = useState("");
  const [showSpeaker, setShowSpeaker] = useState(false);
  const [verse, setVerse] = useState(null);
  const [verseOpen, setVerseOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const savedImages = useRef([]);
  const initial = useRef("");
  const todoRefs = useRef({});

  const noteKey = note
    ? `${note.id || "new"}:${note.book || ""}:${note.chapter || ""}:${note.verse || ""}`
    : "none";
  const snapshot = (s) => JSON.stringify(s);

  useEffect(() => {
    if (!visible) return;
    const parsed = parseNoteBody(note?.body || "");
    const noteImages = Array.isArray(note?.images) ? note.images : [];
    const initTodos = parsed.todos.map((x) => newTodo(x.text, x.checked));
    const initVerse = note?.book && note?.chapter
      ? { book: note.book, chapter: note.chapter, verse: note.verse || 1 } : null;
    setTitle(note?.title || "");
    setBody(toEditorHtml(parsed.text));
    setEditorResetKey((k) => k + 1);
    setTodos(initTodos);
    setImages(noteImages);
    savedImages.current = noteImages;
    setSpeaker(note?.speaker || "");
    setShowSpeaker(!!note?.speaker);
    setVerse(initVerse);
    initial.current = snapshot({
      title: note?.title || "", body: htmlToPlainText(toEditorHtml(parsed.text)),
      todos: initTodos.map(({ text, checked }) => ({ text, checked })),
      images: noteImages, speaker: note?.speaker || "", verse: initVerse,
    });
  }, [noteKey, visible]); // eslint-disable-line react-hooks/exhaustive-deps

  const dirty = useMemo(() => snapshot({
    title, body: htmlToPlainText(body),
    todos: todos.map(({ text, checked }) => ({ text, checked })),
    images, speaker, verse,
  }) !== initial.current, [title, body, todos, images, speaker, verse]);

  const stats = useMemo(() => {
    const text = htmlToPlainText(body).trim();
    const words = text ? text.split(/\s+/).length : 0;
    const items = todos.filter((x) => x.text.trim());
    return { words, done: items.filter((x) => x.checked).length, total: items.length };
  }, [body, todos]);

  if (!note) return null;

  const linked = verse?.book && verse?.chapter;
  const canSave = title.trim() || stats.words > 0 || stats.total > 0 || images.length > 0;
  const progress = stats.total ? stats.done / stats.total : 0;

  const discardAndClose = async () => {
    try {
      await deleteJournalImages(removedJournalImages(images, savedImages.current));
      onClose();
    } catch (error) {
      Alert.alert("Could not remove unsaved images", String(error.message || error));
    }
  };

  const close = () => {
    if (!dirty) return discardAndClose();
    Alert.alert("Discard changes?", "Your unsaved edits will be lost.", [
      { text: "Keep editing", style: "cancel" },
      { text: "Discard", style: "destructive", onPress: discardAndClose },
    ]);
  };

  const addImage = async () => {
    try {
      const image = await pickJournalImage();
      if (image) setImages((list) => [...list, image]);
    } catch (error) {
      Alert.alert("Could not add image", String(error.message || error));
    }
  };

  const save = async () => {
    setBusy(true);
    try {
      const cleanTodos = todos.filter((x) => x.text.trim()).map(({ text, checked }) => ({ text: text.trim(), checked }));
      await saveNote({
        ...note,
        title: title.trim(),
        body: serializeNoteBody(body, cleanTodos),
        images,
        speaker: speaker.trim(),
        book: linked ? verse.book : null,
        chapter: linked ? verse.chapter : null,
        verse: linked ? verse.verse || 1 : null,
      });
      try {
        await deleteJournalImages(removedJournalImages(savedImages.current, images));
      } catch (error) {
        Alert.alert("Note saved", `Some removed images could not be deleted: ${error.message || error}`);
      }
      savedImages.current = images;
      onSaved();
    } catch (error) {
      Alert.alert("Could not save note", String(error.message || error));
    } finally {
      setBusy(false);
    }
  };

  const doRemove = async () => {
    setBusy(true);
    try {
      await deleteNote(note.id);
      try {
        await deleteJournalImages([...savedImages.current, ...images]);
      } catch (error) {
        Alert.alert("Note deleted", `Attached files could not be removed: ${error.message || error}`);
      }
      onSaved();
    } catch (error) {
      Alert.alert("Could not delete note", String(error.message || error));
    } finally {
      setBusy(false);
    }
  };

  const remove = () => Alert.alert("Delete this note?", "This also removes its images and can't be undone.", [
    { text: "Cancel", style: "cancel" },
    { text: "Delete", style: "destructive", onPress: doRemove },
  ]);

  const updateTodo = (id, patch) =>
    setTodos((list) => list.map((x) => (x.id === id ? { ...x, ...patch } : x)));

  const addTodoAfter = (id) => {
    const item = newTodo();
    setTodos((list) => {
      const i = id ? list.findIndex((x) => x.id === id) : list.length - 1;
      const next = [...list];
      next.splice(i + 1, 0, item);
      return next;
    });
    setTimeout(() => todoRefs.current[item.id]?.focus(), 50);
  };

  const insertVerse = (item) => {
    setVerse({ book: item.book, chapter: item.chapter, verse: item.verse || 1 });
    if (item.text) {
      const ref = escapeHtmlText(formatRef(item.book, item.chapter, item.verse));
      const quote = `<blockquote><p><strong>${ref}</strong> — ${escapeHtmlText(item.text)}</p></blockquote>`;
      setBody((prev) => `${toEditorHtml(prev)}${prev ? "<br>" : ""}${quote}`);
      setEditorResetKey((k) => k + 1);
    }
  };

  return (
    <>
      <Sheet visible={visible} onClose={close} title={note.id ? "Edit note" : "New note"}>
        <View style={{ gap: space.md, paddingBottom: space.md }}>
          {/* Writing header */}
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <View style={{ flex: 1 }}>
              <BText variant="caption" soft>{note.id ? "YOUR PERSONAL NOTES" : "CAPTURE A THOUGHT"}</BText>
              <BText weight="semibold" style={{ marginTop: 3 }}>{note.id ? "Make this note meaningful." : "Start with what's on your mind."}</BText>
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 999, backgroundColor: dirty ? `${t.accent}18` : "transparent", borderWidth: 1, borderColor: dirty ? t.accent : t.inkSoft }}>
              <Ionicons name={dirty ? "cloud-upload-outline" : "checkmark-circle-outline"} size={14} color={dirty ? t.accent : t.inkSoft} />
              <BText variant="caption" style={{ color: dirty ? t.accent : t.inkSoft }}>{dirty ? "Unsaved" : "Saved"}</BText>
            </View>
          </View>

          {/* Title */}
          <View>
            <BText variant="caption" soft style={{ marginBottom: 7 }}>NOTE TITLE</BText>
            <Field
              placeholder="Give your note a title..."
              value={title}
              onChangeText={setTitle}
              style={{ marginBottom: 0 }}
            />
          </View>

          {/* Context and metadata */}
          <View style={{ gap: space.sm }}>
            <SectionHeading icon="bookmark-outline" title="Note details" detail="Optional" />
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.xs }}>
              <Chip
                icon="book-outline"
                active={!!linked}
                label={linked ? formatRef(verse.book, verse.chapter, verse.verse) : "Link a Bible verse"}
                onPress={() => setVerseOpen(true)}
                onClear={linked ? () => setVerse(null) : undefined}
              />
              {showSpeaker ? null : (
                <Chip icon="person-add-outline" label="Add speaker" onPress={() => setShowSpeaker(true)} />
              )}
            </View>
            {showSpeaker ? (
              <View style={{ gap: 6 }}>
                <BText variant="caption" soft>SPEAKER / PREACHER</BText>
                <Field
                  placeholder="Who shared this message?"
                  value={speaker}
                  onChangeText={setSpeaker}
                  style={{ marginBottom: 0 }}
                />
              </View>
            ) : null}
          </View>

          {/* Main editor */}
          <View style={{ gap: space.sm }}>
            <SectionHeading icon="create-outline" title="Your thoughts" detail="Write freely" />
            <View style={{ borderWidth: 1, borderColor: t.inkSoft, borderRadius: 14, padding: 10 }}>
              <RichEditorBox
                value={body}
                resetKey={editorResetKey}
                onChangeText={setBody}
                images={images}
                onAddImage={addImage}
                onRemoveImage={(i) => setImages((list) => list.filter((_, idx) => idx !== i))}
                onOpenVerseHelper={() => setVerseOpen(true)}
                placeholder="What stood out to you? Write your reflections, questions, or how you can apply this..."
                minHeight={220}
              />
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Ionicons name="text-outline" size={14} color={t.inkSoft} />
                <BText variant="caption" soft>{stats.words} {stats.words === 1 ? "word" : "words"}</BText>
                <BText variant="caption" soft>·</BText>
                <BText variant="caption" soft>{images.length} {images.length === 1 ? "attachment" : "attachments"}</BText>
              </View>
              <BText variant="caption" soft>Changes are saved when you tap Save</BText>
            </View>
          </View>

          {/* Action items */}
          <View style={{ borderWidth: 1, borderColor: t.inkSoft, borderRadius: 14, padding: 14, gap: space.sm }}>
            <SectionHeading
              icon="checkbox-outline"
              title="Action items"
              detail={stats.total ? `${stats.done}/${stats.total} complete` : "Turn insights into action"}
              action={<Pressable onPress={() => addTodoAfter(null)} accessibilityRole="button" accessibilityLabel="Add action item" hitSlop={8} style={{ padding: 4 }}><Ionicons name="add-circle-outline" size={22} color={t.accent} /></Pressable>}
            />
            {stats.total > 0 ? (
              <View style={{ height: 5, borderRadius: 99, backgroundColor: t.inkSoft, overflow: "hidden" }}>
                <View style={{ height: 5, width: `${progress * 100}%`, borderRadius: 99, backgroundColor: t.accent }} />
              </View>
            ) : null}
            {todos.length === 0 ? (
              <Pressable onPress={() => addTodoAfter(null)} style={{ flexDirection: "row", alignItems: "center", gap: 9, paddingVertical: 7 }}>
                <Ionicons name="add-circle-outline" size={19} color={t.accent} />
                <BText variant="caption" style={{ color: t.inkSoft }}>Add a reminder, takeaway, or next step</BText>
              </Pressable>
            ) : null}
            {todos.map((todo) => (
              <View key={todo.id} style={{ flexDirection: "row", alignItems: "center", gap: space.xs, minHeight: 42 }}>
                <Pressable
                  onPress={() => updateTodo(todo.id, { checked: !todo.checked })}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: todo.checked }}
                  hitSlop={8}
                  style={{
                    width: 23, height: 23, borderRadius: 7, borderWidth: 1.5,
                    borderColor: todo.checked ? t.accent : t.inkSoft,
                    backgroundColor: todo.checked ? t.accent : "transparent",
                    alignItems: "center", justifyContent: "center",
                  }}
                >
                  {todo.checked ? <Ionicons name="checkmark" size={15} color={t.onAccent} /> : null}
                </Pressable>
                <TextInput
                  ref={(r) => { todoRefs.current[todo.id] = r; }}
                  value={todo.text}
                  onChangeText={(text) => updateTodo(todo.id, { text })}
                  placeholder="Write an action item..."
                  placeholderTextColor={t.inkSoft}
                  returnKeyType="next"
                  blurOnSubmit={false}
                  onSubmitEditing={() => todo.text.trim() && addTodoAfter(todo.id)}
                  style={{
                    flex: 1, color: todo.checked ? t.inkSoft : t.ink, fontSize: 15,
                    textDecorationLine: todo.checked ? "line-through" : "none",
                    paddingVertical: 8,
                  }}
                />
                <IconButton icon="close" label="Remove checklist item" size={18}
                  onPress={() => setTodos((list) => list.filter((x) => x.id !== todo.id))} />
              </View>
            ))}
            {todos.length > 0 ? (
              <Button small variant="ghost" icon="add-circle-outline" label="Add another item" onPress={() => addTodoAfter(null)} style={{ alignSelf: "flex-start" }} />
            ) : null}
          </View>

          {/* Save controls */}
          <View style={{ gap: space.sm, paddingTop: space.xs }}>
            <Button
              label={busy ? "Saving..." : dirty ? "Save note" : "Up to date"}
              icon="checkmark-circle-outline"
              onPress={save}
              disabled={!canSave || busy || (!dirty && !!note.id)}
              loading={busy}
              style={{ width: "100%" }}
            />
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              {note.id ? <Button small variant="ghost" icon="trash-outline" label="Delete note" onPress={remove} disabled={busy} /> : <View />}
              <Pressable onPress={close} disabled={busy} hitSlop={8} style={{ padding: 8 }}>
                <BText variant="caption" soft>Close editor</BText>
              </Pressable>
            </View>
          </View>
        </View>
      </Sheet>

      <VerseHelperSheet
        visible={verseOpen}
        version={version}
        onClose={() => setVerseOpen(false)}
        onSelectVerse={insertVerse}
      />
    </>
  );
}

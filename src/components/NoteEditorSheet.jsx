import React, { useEffect, useRef, useState } from "react";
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
import {
  escapeHtmlText,
  htmlToPlainText,
  parseNoteBody,
  serializeNoteBody,
  toEditorHtml,
} from "../utils/noteText";

export default function NoteEditorSheet({ visible, note, onClose, onSaved }) {
  const t = useTheme();
  const version = useSettings((s) => s.version);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [editorResetKey, setEditorResetKey] = useState(0);
  const [todos, setTodos] = useState([]);
  const [images, setImages] = useState([]);
  const [speaker, setSpeaker] = useState("");
  const [verse, setVerse] = useState(null);
  const [verseOpen, setVerseOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const savedImages = useRef([]);
  const noteKey = note
    ? `${note.id || "new"}:${note.book || ""}:${note.chapter || ""}:${note.verse || ""}`
    : "none";

  useEffect(() => {
    const parsed = parseNoteBody(note?.body || "");
    setTitle(note?.title || "");
    setBody(toEditorHtml(parsed.text));
    setEditorResetKey((key) => key + 1);
    setTodos(parsed.todos);
    const noteImages = Array.isArray(note?.images) ? note.images : [];
    setImages(noteImages);
    savedImages.current = noteImages;
    setSpeaker(note?.speaker || "");
    setVerse(note?.book && note?.chapter ? { book: note.book, chapter: note.chapter, verse: note.verse || 1 } : null);
  }, [noteKey, visible]);

  if (!note) return null;
  const linked = verse?.book && verse?.chapter;
  const canSave =
    title.trim().length > 0 ||
    htmlToPlainText(body).length > 0 ||
    todos.some((todo) => todo.text.trim()) ||
    images.length > 0;

  const close = async () => {
    try {
      await deleteJournalImages(removedJournalImages(images, savedImages.current));
      onClose();
    } catch (error) {
      Alert.alert("Could not remove unsaved images", String(error.message || error));
    }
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
      await saveNote({
        ...note,
        title: title.trim(),
        body: serializeNoteBody(body, todos),
        images,
        speaker,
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

  const remove = async () => {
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

  return (
    <>
      <Sheet visible={visible} onClose={close} title={note.id ? "Edit note" : "New note"}>
        {linked ? (
          <BText variant="caption" soft style={{ marginBottom: space.sm }}>
            {formatRef(verse.book, verse.chapter, verse.verse)}
          </BText>
        ) : null}
        <Field placeholder="Title" value={title} onChangeText={setTitle} style={{ marginBottom: space.md }} />
        <RichEditorBox
          value={body}
          resetKey={editorResetKey}
          onChangeText={setBody}
          images={images}
          onAddImage={addImage}
          onRemoveImage={(index) => setImages((list) => list.filter((_, i) => i !== index))}
          onOpenVerseHelper={() => setVerseOpen(true)}
          placeholder="What stood out to you?"
          minHeight={140}
        />
        {todos.length ? (
          <View style={{ gap: space.xs, marginTop: space.md }}>
            {todos.map((todo, index) => (
              <View key={index} style={{ flexDirection: "row", alignItems: "center", gap: space.xs }}>
                <Pressable
                  onPress={() => setTodos((list) => list.map((item, i) => i === index ? { ...item, checked: !item.checked } : item))}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: todo.checked }}
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: 7,
                    borderWidth: 1.5,
                    borderColor: todo.checked ? t.accent : t.inkSoft,
                    backgroundColor: todo.checked ? t.accent : "transparent",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {todo.checked ? <Ionicons name="checkmark" size={15} color={t.onAccent} /> : null}
                </Pressable>
                <TextInput
                  value={todo.text}
                  onChangeText={(text) => setTodos((list) => list.map((item, i) => i === index ? { ...item, text } : item))}
                  placeholder="List item"
                  placeholderTextColor={t.inkSoft}
                  style={{
                    flex: 1,
                    color: t.ink,
                    fontSize: 15,
                    textDecorationLine: todo.checked ? "line-through" : "none",
                  }}
                />
                <IconButton
                  icon="close"
                  label="Remove checklist item"
                  size={18}
                  onPress={() => setTodos((list) => list.filter((_, i) => i !== index))}
                />
              </View>
            ))}
          </View>
        ) : null}
        <Button
          small
          variant="ghost"
          icon="checkbox-outline"
          label="Add checklist item"
          onPress={() => setTodos((list) => [...list, { text: "", checked: false }])}
          style={{ alignSelf: "flex-start", marginTop: space.xs }}
        />
        <View style={{ flexDirection: "row", gap: space.sm, marginTop: space.md }}>
          <Button variant="soft" label="Verse helper" onPress={() => setVerseOpen(true)} />
        </View>
        <View style={{ flexDirection: "row", gap: space.sm, marginTop: space.lg }}>
          <Button label="Save note" onPress={save} disabled={!canSave} loading={busy} style={{ flex: 1 }} />
          {note.id ? <Button variant="soft" label="Delete" onPress={remove} disabled={busy} /> : null}
        </View>
      </Sheet>

      <VerseHelperSheet
        visible={verseOpen}
        version={version}
        onClose={() => setVerseOpen(false)}
        onSelectVerse={(item) => {
          setVerse({ book: item.book, chapter: item.chapter, verse: item.verse || 1 });
          if (item.text) {
            const reference = escapeHtmlText(formatRef(item.book, item.chapter, item.verse));
            const quote = `<blockquote><p><strong>${reference}</strong> — ${escapeHtmlText(item.text)}</p></blockquote>`;
            setBody((prev) => `${toEditorHtml(prev)}${prev ? "<br>" : ""}${quote}`);
            setEditorResetKey((key) => key + 1);
          }
        }}
      />
    </>
  );
}
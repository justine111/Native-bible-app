import React, { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, TextInput, View } from "react-native";
import Ionicons from "../beui/Icon";
import { BText, Button, HIGHLIGHTS, Sheet, highlightFill, radius, space, useTheme } from "../beui";
import { AppAlert as Alert } from "../services/appDialog";
import { formatRef } from "../data/books";
import { deleteNote, getReferencePassage, saveNote } from "../db/queries";
import { useSettings } from "../store/settings";
import VerseHelperSheet from "./VerseHelperSheet";
import RichEditorBox from "./RichEditorBox";
import { deleteJournalImages, pickJournalImage, removedJournalImages } from "../services/journalImages";
import { htmlToPlainText, parseNoteBody, serializeNoteBody } from "../utils/noteText";

const LABELS = ["encouragement", "obedience", "sin", "worship", "memorization"];

export default function NoteEditorSheet({ visible, note, onClose, onSaved }) {
  const t = useTheme();
  const version = useSettings((s) => s.version);

  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [isPrivate, setIsPrivate] = useState(true);
  const [labels, setLabels] = useState([]);
  const [colorId, setColorId] = useState(null);
  const [verse, setVerse] = useState(null);
  const [verseText, setVerseText] = useState("");
  const [verseOpen, setVerseOpen] = useState(false);
  const [images, setImages] = useState([]);
  const [busy, setBusy] = useState(false);

  const savedImages = useRef([]);
  const initial = useRef("");
  const snap = (s) => JSON.stringify(s);
  const noteKey = note ? `${note.id || "new"}:${note.book || ""}:${note.chapter || ""}:${note.verse || ""}:${note.end_verse || ""}` : "none";

  useEffect(() => {
    if (!visible || !note) return;
    const parsed = parseNoteBody(note.body || "");
    const noteImages = Array.isArray(note.images) ? note.images : [];
    const initVerse = note.book && note.chapter
      ? { book: note.book, chapter: note.chapter, verse: note.verse ?? null, endVerse: note.end_verse ?? null }
      : null;
    const initLabels = Array.isArray(note.labels) ? note.labels : [];
    const initColor = note.color || null;

    setTitle(note.title || "");
    setBody(parsed.text || "");
    setIsPrivate(note.isPrivate ?? true);
    setLabels(initLabels);
    setColorId(initColor);
    setVerse(initVerse);
    setVerseText("");
    setImages(noteImages);
    savedImages.current = noteImages;
    initial.current = snap({ title: note.title || "", body: parsed.text || "", isPrivate: note.isPrivate ?? true, labels: initLabels, colorId: initColor, verse: initVerse });
  }, [noteKey, visible]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!verse) return setVerseText("");
    let alive = true;
    getReferencePassage(version, verse)
      .then((p) => alive && p?.text && setVerseText(p.text))
      .catch(() => {});
    return () => { alive = false; };
  }, [verse, version]);

  const dirty = snap({ title, body, isPrivate, labels, colorId, verse }) !== initial.current;
  const canSave = useMemo(() => Boolean(title.trim() || body.trim() || verse || images.length), [title, body, verse, images.length]);
  if (!note) return null;

  const toggleLabel = (tag) => setLabels((prev) => (prev.includes(tag) ? prev.filter((x) => x !== tag) : [...prev, tag]));

  const addImage = async () => {
    try {
      const img = await pickJournalImage();
      if (img) setImages((list) => [...list, img]);
    } catch (e) {
      Alert.alert("Could not add image", String(e.message || e));
    }
  };

  const close = () => {
    if (!dirty && images.length === savedImages.current.length) return onClose();
    Alert.alert("Discard changes?", "Your unsaved edits will be lost.", [
      { text: "Keep editing", style: "cancel" },
      {
        text: "Discard",
        style: "destructive",
        onPress: async () => {
          await deleteJournalImages(removedJournalImages(images, savedImages.current)).catch(() => {});
          onClose();
        },
      },
    ]);
  };

  const save = async () => {
    setBusy(true);
    try {
      await saveNote({
        ...note,
        title: title.trim(),
        body: serializeNoteBody(htmlToPlainText(body), []),
        images,
        isPrivate,
        labels,
        color: colorId,
        book: verse ? verse.book : null,
        chapter: verse ? verse.chapter : null,
        verse: verse ? verse.verse ?? null : null,
        endVerse: verse ? verse.endVerse : null,
      });
      await deleteJournalImages(removedJournalImages(savedImages.current, images)).catch(() => {});
      savedImages.current = images;
      onSaved();
    } catch (e) {
      Alert.alert("Could not save note", String(e.message || e));
    } finally {
      setBusy(false);
    }
  };

  const remove = () =>
    Alert.alert("Delete this note?", "This can't be undone.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          setBusy(true);
          try {
            await deleteNote(note.id);
            await deleteJournalImages([...savedImages.current, ...images]).catch(() => {});
            onSaved();
          } finally {
            setBusy(false);
          }
        },
      },
    ]);

  return (
    <>
      <Sheet visible={visible} onClose={close} title="Note">
        <View style={{ gap: space.md, paddingBottom: space.lg }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Pressable
              onPress={() => setIsPrivate((v) => !v)}
              style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: t.surfaceAlt }}
            >
              <Ionicons name={isPrivate ? "lock-closed" : "lock-open-outline"} size={14} color={t.ink} />
              <BText variant="caption">{isPrivate ? "Private" : "Shared"}</BText>
            </Pressable>
            <View style={{ flexDirection: "row", gap: space.sm }}>
              {note.id ? <Button small variant="ghost" label="Delete" onPress={remove} disabled={busy} /> : null}
              <Button small label={busy ? "Saving..." : "Save"} onPress={save} disabled={!canSave || busy} loading={busy} />
            </View>
          </View>

          <View style={{ borderRadius: radius.md, backgroundColor: t.surfaceAlt, padding: space.md, gap: space.xs }}>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="Title (optional)"
              placeholderTextColor={t.inkSoft}
              style={{ color: t.ink, fontSize: 16, fontWeight: "600" }}
            />
            <RichEditorBox
              value={body}
              onChangeText={setBody}
              images={images}
              onAddImage={addImage}
              onRemoveImage={(i) => setImages((list) => list.filter((_, idx) => idx !== i))}
              onOpenVerseHelper={() => setVerseOpen(true)}
              minHeight={110}
            />
          </View>

          {verse ? (
            <View style={{ borderRadius: radius.md, backgroundColor: t.accentSoft, borderLeftWidth: 3, borderLeftColor: t.accent, padding: space.md, gap: 4 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <BText variant="label" color={t.accent}>{formatRef(verse.book, verse.chapter, verse.verse, verse.endVerse)}</BText>
                <Pressable onPress={() => { setVerse(null); setVerseText(""); }} hitSlop={8}>
                  <Ionicons name="close" size={16} color={t.inkSoft} />
                </Pressable>
              </View>
              {verseText ? <BText variant="caption" style={{ color: t.ink }}>{verseText}</BText> : null}
            </View>
          ) : null}

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {LABELS.map((tag) => {
              const active = labels.includes(tag);
              return (
                <Pressable
                  key={tag}
                  onPress={() => toggleLabel(tag)}
                  style={{
                    paddingHorizontal: 14,
                    paddingVertical: 8,
                    borderRadius: radius.pill,
                    borderWidth: 1,
                    borderColor: active ? t.accent : t.line,
                    backgroundColor: active ? t.accentSoft : "transparent",
                  }}
                >
                  <BText variant="caption" style={{ color: active ? t.accent : t.ink }}>{tag}</BText>
                </Pressable>
              );
            })}
          </ScrollView>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
            <Pressable
              onPress={() => setColorId(null)}
              style={{ width: 32, height: 32, borderRadius: 16, borderWidth: colorId === null ? 2 : 1, borderColor: colorId === null ? t.ink : t.line, alignItems: "center", justifyContent: "center" }}
            >
              <Ionicons name="ban-outline" size={15} color={t.inkSoft} />
            </Pressable>
            {HIGHLIGHTS.map((s) => (
              <Pressable
                key={s.id}
                onPress={() => setColorId(s.id)}
                style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: highlightFill(s.id, t.mode), borderWidth: colorId === s.id ? 2.5 : 0, borderColor: t.ink }}
              />
            ))}
          </ScrollView>
        </View>
      </Sheet>

      <VerseHelperSheet
        visible={verseOpen}
        version={version}
        onClose={() => setVerseOpen(false)}
        onSelectVerse={(item) => {
          setVerse({ book: item.book, chapter: item.chapter, verse: item.verse, endVerse: item.endVerse });
          setVerseText(item.text || "");
        }}
      />
    </>
  );
}
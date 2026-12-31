import React, { useEffect, useRef, useState } from "react";
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, Switch, TextInput, View } from "react-native";
import Ionicons from "../beui/Icon";
import { BText, Button, Field, IconButton, Screen, fonts, radius, space, useTheme } from "../beui";
import { formatRef } from "../data/books";
import { getVerseText } from "../db/queries";
import { cancelPrayerReminder, ensureReminderPermission, formatReminderTime, scheduleDailyPrayerReminder } from "../services/prayerReminders";
import { useSettings } from "../store/settings";
import { PRAYER_CATEGORIES, normalizePrayer, useVigilStore } from "../store/vigil";
import { deleteJournalImages, pickJournalImage, removedJournalImages } from "../services/journalImages";
import { htmlToPlainText } from "../utils/noteText";
import RichEditorBox from "../components/RichEditorBox";
import VerseHelperSheet from "../components/VerseHelperSheet";

const PRESETS = [["Morning", 7, 0], ["Noon", 12, 0], ["Evening", 19, 0]];

export default function PrayerEditorScreen({ navigation, route }) {
  const t = useTheme();
  const params = route.params || {};
  const id = params.id || null;
  const version = useSettings((s) => s.version);
  const stored = useVigilStore((s) => (id ? s.prayers.find((p) => p.id === id) : null));
  const savePrayer = useVigilStore((s) => s.savePrayer);
  const deletePrayer = useVigilStore((s) => s.deletePrayer);

  const initial = useRef({
    ...normalizePrayer(stored || { id, category: params.category || "request", title: "", body: "", answered: false, verse: params.book ? { book: params.book, chapter: params.chapter, verse: params.verse || 1 } : null }),
    images: stored?.images || [],
  }).current;

  const [category, setCategory] = useState(initial.category);
  const [title, setTitle] = useState(initial.title);
  const [body, setBody] = useState(htmlToPlainText(initial.body));
  const [images, setImages] = useState(initial.images);
  const [verse, setVerse] = useState(initial.verse);
  const [verseText, setVerseText] = useState("");
  const [verseOpen, setVerseOpen] = useState(false);
  const [answered, setAnswered] = useState(initial.answered);
  const [reminder, setReminder] = useState(initial.reminder);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!verse) return setVerseText("");
    let alive = true;
    getVerseText(version, verse.book, verse.chapter, verse.verse)
      .then((txt) => alive && txt && setVerseText(txt))
      .catch(() => {});
    return () => { alive = false; };
  }, [verse, version]);

  const canSave = Boolean(title.trim() || body.trim() || verse || images.length);

  const addImage = async () => {
    try {
      const img = await pickJournalImage();
      if (img) setImages((list) => [...list, img]);
    } catch (e) {
      Alert.alert("Could not add image", String(e.message || e));
    }
  };

  const save = async () => {
    setSaving(true);
    try {
      await cancelPrayerReminder(initial.reminder.notificationId);
      let notificationId = null;
      let enabled = reminder.enabled;
      if (enabled) {
        const ok = await ensureReminderPermission();
        if (ok) {
          notificationId = await scheduleDailyPrayerReminder({ title: title.trim() || "Prayer", hour: reminder.hour, minute: reminder.minute });
        } else {
          enabled = false;
        }
      }
      savePrayer({ id, category, title: title.trim(), body, images, verse, answered, reminder: { ...reminder, enabled, notificationId } });
      await deleteJournalImages(removedJournalImages(initial.images, images)).catch(() => {});
      navigation.goBack();
    } finally {
      setSaving(false);
    }
  };

  const remove = () =>
    Alert.alert("Delete prayer?", "This removes it from your journal.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          await cancelPrayerReminder(initial.reminder.notificationId);
          deletePrayer(id);
          await deleteJournalImages([...initial.images, ...images]).catch(() => {});
          navigation.goBack();
        },
      },
    ]);

  const step = (mins) => {
    const total = (reminder.hour * 60 + reminder.minute + mins + 1440) % 1440;
    setReminder({ ...reminder, hour: Math.floor(total / 60), minute: total % 60 });
  };

  return (
    <Screen>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: space.md }}>
          <Button small variant="ghost" label="Cancel" onPress={() => navigation.goBack()} />
          <BText variant="heading" style={{ flex: 1, textAlign: "center" }}>{id ? "Prayer" : "New prayer"}</BText>
          <Button small label="Save" onPress={save} disabled={!canSave} loading={saving} />
        </View>

        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: space.xxl }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
            {PRAYER_CATEGORIES.map((c) => {
              const active = category === c.id;
              return (
                <Pressable
                  key={c.id}
                  onPress={() => setCategory(c.id)}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                    paddingHorizontal: 14,
                    paddingVertical: 8,
                    borderRadius: radius.pill,
                    borderWidth: 1,
                    borderColor: active ? t.accent : t.line,
                    backgroundColor: active ? t.accentSoft : t.surface,
                  }}
                >
                  <Ionicons name={c.icon} size={16} color={active ? t.accent : t.inkSoft} />
                  <BText variant="caption" style={{ color: active ? t.accent : t.ink }}>{c.label}</BText>
                </Pressable>
              );
            })}
          </ScrollView>

          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="What are you praying about?"
            placeholderTextColor={t.inkSoft}
            style={{ color: t.ink, fontFamily: fonts.heading, fontSize: 24 }}
          />

          <RichEditorBox
            value={body}
            onChangeText={setBody}
            images={images}
            onAddImage={addImage}
            onRemoveImage={(i) => setImages((list) => list.filter((_, idx) => idx !== i))}
            onOpenVerseHelper={() => setVerseOpen(true)}
            placeholder="Write your prayer..."
            minHeight={120}
          />

          {verse ? (
            <View style={{ borderRadius: radius.md, backgroundColor: t.accentSoft, padding: space.md, gap: 4 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <BText variant="label" color={t.accent}>{formatRef(verse.book, verse.chapter, verse.verse)}</BText>
                <Pressable onPress={() => { setVerse(null); setVerseText(""); }} hitSlop={8}>
                  <Ionicons name="close" size={16} color={t.inkSoft} />
                </Pressable>
              </View>
              {verseText ? <BText variant="caption" style={{ color: t.ink }}>{verseText}</BText> : null}
            </View>
          ) : (
            <Pressable onPress={() => setVerseOpen(true)} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Ionicons name="add-circle-outline" size={20} color={t.ink} />
              <BText>Add Verse</BText>
            </Pressable>
          )}

          <View style={{ backgroundColor: t.surface, borderRadius: radius.md, borderWidth: 1, borderColor: t.line, padding: space.md, gap: space.sm }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <BText variant="heading">Remind me</BText>
              <Switch value={reminder.enabled} onValueChange={(v) => setReminder({ ...reminder, enabled: v })} trackColor={{ true: t.accent }} />
            </View>
            {reminder.enabled ? (
              <View style={{ gap: space.sm }}>
                <View style={{ flexDirection: "row", gap: space.sm }}>
                  {PRESETS.map(([label, h, m]) => (
                    <Button key={label} small variant={reminder.hour === h && reminder.minute === m ? "soft" : "ghost"} label={label} onPress={() => setReminder({ ...reminder, hour: h, minute: m })} />
                  ))}
                </View>
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.md }}>
                  <IconButton icon="remove" label="Earlier" onPress={() => step(-15)} />
                  <BText variant="label">{formatReminderTime(reminder.hour, reminder.minute)}</BText>
                  <IconButton icon="add" label="Later" onPress={() => step(15)} />
                </View>
              </View>
            ) : null}
          </View>

          <View style={{ backgroundColor: t.surface, borderRadius: radius.md, borderWidth: 1, borderColor: t.line, padding: space.md, gap: space.sm }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <BText variant="heading">Answered</BText>
              <Switch value={answered} onValueChange={setAnswered} trackColor={{ true: t.accent }} />
            </View>
            {answered ? <Field placeholder="Testimony..." value={body} onChangeText={setBody} /> : null}
          </View>

          {id ? <Button variant="ghost" icon="trash-outline" label="Delete prayer" onPress={remove} /> : null}
        </ScrollView>
      </KeyboardAvoidingView>

      <VerseHelperSheet
        visible={verseOpen}
        version={version}
        onClose={() => setVerseOpen(false)}
        onSelectVerse={(item) => {
          setVerse({ book: item.book, chapter: item.chapter, verse: item.verse || 1 });
          setVerseText(item.text || "");
        }}
      />
    </Screen>
  );
}
import React, { useEffect, useRef, useState } from "react";
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, Switch, TextInput, View } from "react-native";
import Ionicons from "../beui/Icon";
import { BText, Button, Field, IconButton, Screen, Sheet, fonts, radius, space, useTheme } from "../beui";
import { formatRef } from "../data/books";
import { getVerseText } from "../db/queries";
import { ensureVersion } from "../db/seed";
import {
  cancelPrayerReminder,
  ensureReminderPermission,
  formatReminderTime,
  scheduleDailyPrayerReminder,
} from "../services/prayerReminders";
import { isOnlineVersion } from "../services/onlineBible";
import { useSettings } from "../store/settings";
import { PRAYER_CATEGORIES, localDateKey, normalizePrayer, useVigilStore } from "../store/vigil";
import { parseReference } from "../utils/reference";

const PRESETS = [
  ["Morning", 7, 0],
  ["Noon", 12, 0],
  ["Evening", 19, 0],
  ["Night", 21, 0],
];

function Row({ children, style }) {
  const t = useTheme();
  return (
    <View
      style={[
        {
          backgroundColor: t.surface,
          borderRadius: radius.md,
          borderWidth: 1,
          borderColor: t.line,
          padding: space.md,
          gap: space.md,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

// params: { id } to edit, or { book, chapter, verse } to start a prayer about a verse.
export default function PrayerEditorScreen({ navigation, route }) {
  const t = useTheme();
  const params = route.params || {};
  const id = params.id || null;
  const version = useSettings((s) => s.version);
  const textVersion = version;
  const stored = useVigilStore((s) => (id ? s.prayers.find((p) => p.id === id) : null));
  const savePrayer = useVigilStore((s) => s.savePrayer);
  const markPrayed = useVigilStore((s) => s.markPrayed);
  const deletePrayer = useVigilStore((s) => s.deletePrayer);

  const initial = useRef(
    normalizePrayer(
      stored || {
        id,
        category: params.category || "request",
        title: "",
        body: "",
        answered: false,
        verse: params.book ? { book: params.book, chapter: params.chapter, verse: params.verse || 1 } : null,
      }
    )
  ).current;
  const [category, setCategory] = useState(initial.category);
  const [title, setTitle] = useState(initial.title);
  const [body, setBody] = useState(initial.body);
  const [verse, setVerse] = useState(initial.verse);
  const [verseText, setVerseText] = useState("");
  const [answered, setAnswered] = useState(initial.answered);
  const [reminder, setReminder] = useState(initial.reminder);
  const [linkSheet, setLinkSheet] = useState(false);
  const [refInput, setRefInput] = useState("");
  const [refError, setRefError] = useState("");
  const [saving, setSaving] = useState(false);
  const leaving = useRef(false);

  const dirty =
    category !== initial.category ||
    title !== initial.title ||
    body !== initial.body ||
    answered !== initial.answered ||
    JSON.stringify(verse) !== JSON.stringify(initial.verse) ||
    reminder.enabled !== initial.reminder.enabled ||
    reminder.hour !== initial.reminder.hour ||
    reminder.minute !== initial.reminder.minute;

  useEffect(() => {
    if (!verse) {
      setVerseText("");
      return undefined;
    }
    let alive = true;
    (isOnlineVersion(textVersion)
      ? getVerseText(textVersion, verse.book, verse.chapter, verse.verse)
      : ensureVersion(textVersion).then(() =>
          getVerseText(textVersion, verse.book, verse.chapter, verse.verse)
        ))
      .then((value) => alive && setVerseText(value))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [verse, textVersion]);

  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;
  useEffect(
    () =>
      navigation.addListener("beforeRemove", (event) => {
        if (leaving.current || !dirtyRef.current) return;
        event.preventDefault();
        Alert.alert("Discard changes?", "Your changes to this prayer will be lost.", [
          { text: "Keep editing", style: "cancel" },
          {
            text: "Discard",
            style: "destructive",
            onPress: () => {
              leaving.current = true;
              navigation.dispatch(event.data.action);
            },
          },
        ]);
      }),
    [navigation]
  );

  const canSave = title.trim().length > 0 || body.trim().length > 0;

  const save = async () => {
    setSaving(true);
    try {
      await cancelPrayerReminder(initial.reminder.notificationId);
      let notificationId = null;
      let enabled = reminder.enabled;
      if (enabled) {
        const ok = await ensureReminderPermission();
        if (ok) {
          notificationId = await scheduleDailyPrayerReminder({
            title: title.trim() || "Your prayer",
            hour: reminder.hour,
            minute: reminder.minute,
          });
        } else {
          enabled = false;
          Alert.alert("Notifications are off", "Allow notifications for Versea in your phone settings to get prayer reminders.");
        }
      }
      savePrayer({
        id,
        category,
        title,
        body,
        verse,
        answered,
        reminder: { enabled, hour: reminder.hour, minute: reminder.minute, notificationId },
      });
      leaving.current = true;
      navigation.goBack();
    } catch (error) {
      Alert.alert("Could not save prayer", String(error.message || error));
    } finally {
      setSaving(false);
    }
  };

  const remove = () =>
    Alert.alert("Delete prayer?", "This removes it from your prayer journal.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          await cancelPrayerReminder(initial.reminder.notificationId);
          deletePrayer(id);
          leaving.current = true;
          navigation.goBack();
        },
      },
    ]);

  const linkVerse = () => {
    const parsed = parseReference(refInput);
    if (!parsed) {
      setRefError("Enter a reference such as Philippians 4:6.");
      return;
    }
    setVerse({ book: parsed.book, chapter: parsed.chapter, verse: parsed.verse || 1 });
    setLinkSheet(false);
    setRefInput("");
    setRefError("");
  };

  const step = (minutes) => {
    const total = (reminder.hour * 60 + reminder.minute + minutes + 1440) % 1440;
    setReminder({ ...reminder, hour: Math.floor(total / 60), minute: total % 60 });
  };

  const today = localDateKey();
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    return { key: localDateKey(d), label: d.toLocaleDateString(undefined, { weekday: "narrow" }), isToday: i === 6 };
  });
  const prayedDates = stored ? normalizePrayer(stored).prayedDates : [];
  const prayedToday = prayedDates.includes(today);
  const answeredColor = t.mode === "dark" ? "#9FD1B6" : "#2F6B55";

  return (
    <Screen>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: space.md, gap: space.sm }}>
          <Button small variant="ghost" label="Cancel" onPress={() => navigation.goBack()} />
          <BText variant="heading" style={{ flex: 1, textAlign: "center" }}>
            {id ? "Prayer" : "New prayer"}
          </BText>
          <Button small label="Save" onPress={save} disabled={!canSave} loading={saving} />
        </View>

        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: space.lg, paddingBottom: space.xxl, gap: space.md }}
        >
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
            {PRAYER_CATEGORIES.map((c) => {
              const selected = category === c.id;
              return (
                <Pressable
                  key={c.id}
                  onPress={() => setCategory(c.id)}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                    height: 40,
                    paddingHorizontal: 14,
                    borderRadius: radius.pill,
                    borderWidth: 1,
                    borderColor: selected ? t.accent : t.line,
                    backgroundColor: selected ? t.accentSoft : t.surface,
                  }}
                >
                  <Ionicons name={c.icon} size={17} color={selected ? t.accent : t.inkSoft} />
                  <BText variant="label" color={selected ? t.accent : t.ink}>
                    {c.label}
                  </BText>
                </Pressable>
              );
            })}
          </ScrollView>

          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="What are you praying about?"
            placeholderTextColor={t.inkSoft}
            accessibilityLabel="Prayer title"
            multiline
            style={{ color: t.ink, fontFamily: fonts.heading, fontSize: 28, lineHeight: 36, paddingVertical: 0 }}
          />

          <Row>
            <TextInput
              value={body}
              onChangeText={setBody}
              placeholder="Write your prayer…"
              placeholderTextColor={t.inkSoft}
              accessibilityLabel="Prayer text"
              multiline
              textAlignVertical="top"
              scrollEnabled={false}
              style={{ color: t.ink, fontFamily: fonts.ui, fontSize: 16, lineHeight: 26, minHeight: 130, paddingVertical: 0 }}
            />
          </Row>

          {verse ? (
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
                {verseText || "Loading verse\u2026"}
              </BText>
              <View style={{ flexDirection: "row", alignItems: "center" }}>
                <BText variant="label" color={t.accent} style={{ flex: 1 }}>
                  {formatRef(verse.book, verse.chapter, verse.verse)}
                </BText>
                <Button small variant="ghost" label="Change" onPress={() => setLinkSheet(true)} />
                <IconButton icon="close" label="Remove linked verse" size={18} onPress={() => setVerse(null)} />
              </View>
            </View>
          ) : (
            <Button variant="soft" icon="book-outline" label="Link a verse" onPress={() => setLinkSheet(true)} />
          )}

          <Row>
            <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
              <Ionicons name="notifications-outline" size={22} color={t.accent} />
              <View style={{ flex: 1 }}>
                <BText variant="heading">Remind me</BText>
                <BText variant="caption" soft>
                  {reminder.enabled ? `Every day at ${formatReminderTime(reminder.hour, reminder.minute)}` : "No reminder"}
                </BText>
              </View>
              <Switch
                value={reminder.enabled}
                onValueChange={(value) => setReminder({ ...reminder, enabled: value })}
                trackColor={{ true: t.accent }}
                accessibilityLabel="Daily reminder"
              />
            </View>
            {reminder.enabled ? (
              <View style={{ gap: space.sm }}>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
                  {PRESETS.map(([label, h, m]) => {
                    const selected = reminder.hour === h && reminder.minute === m;
                    return (
                      <Pressable
                        key={label}
                        onPress={() => setReminder({ ...reminder, hour: h, minute: m })}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        style={{
                          height: 36,
                          paddingHorizontal: 14,
                          borderRadius: radius.pill,
                          justifyContent: "center",
                          borderWidth: 1,
                          borderColor: selected ? t.accent : t.line,
                          backgroundColor: selected ? t.accentSoft : "transparent",
                        }}
                      >
                        <BText variant="label" color={selected ? t.accent : t.ink}>
                          {label}
                        </BText>
                      </Pressable>
                    );
                  })}
                </View>
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.lg }}>
                  <IconButton icon="remove" label="15 minutes earlier" variant="outline" onPress={() => step(-15)} />
                  <BText variant="title" style={{ minWidth: 110, textAlign: "center" }}>
                    {formatReminderTime(reminder.hour, reminder.minute)}
                  </BText>
                  <IconButton icon="add" label="15 minutes later" variant="outline" onPress={() => step(15)} />
                </View>
              </View>
            ) : null}
          </Row>

          <Row>
            <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
              <Ionicons name={answered ? "checkmark-circle" : "checkmark-circle-outline"} size={22} color={answered ? answeredColor : t.inkSoft} />
              <View style={{ flex: 1 }}>
                <BText variant="heading">Answered</BText>
                <BText variant="caption" soft>
                  Mark it when God moves.
                </BText>
              </View>
              <Switch
                value={answered}
                onValueChange={setAnswered}
                trackColor={{ true: answeredColor }}
                accessibilityLabel="Prayer answered"
              />
            </View>
          </Row>

          {id ? (
            <Row>
              <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" }}>
                <BText variant="title">
                  Prayed {prayedDates.length} {prayedDates.length === 1 ? "day" : "days"}
                </BText>
                <BText variant="caption" soft>
                  Last 7 days
                </BText>
              </View>
              <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                {week.map((day) => {
                  const done = prayedDates.includes(day.key);
                  return (
                    <View
                      key={day.key}
                      accessibilityLabel={`${day.key}: ${done ? "prayed" : "not prayed"}`}
                      style={{ alignItems: "center", gap: 4 }}
                    >
                      <View
                        style={{
                          width: 34,
                          height: 34,
                          borderRadius: 17,
                          alignItems: "center",
                          justifyContent: "center",
                          backgroundColor: done ? answeredColor : "transparent",
                          borderWidth: day.isToday ? 2 : 1,
                          borderColor: day.isToday ? t.accentWarm : t.line,
                        }}
                      >
                        {done ? <Ionicons name="checkmark" size={17} color={t.mode === "dark" ? "#06133C" : "#FFFFFF"} /> : null}
                      </View>
                      <BText variant="caption" soft>
                        {day.label}
                      </BText>
                    </View>
                  );
                })}
              </View>
              <Button
                icon={prayedToday ? "checkmark" : "heart"}
                label={prayedToday ? "Prayed today" : "I prayed today"}
                onPress={() => markPrayed(id)}
                disabled={prayedToday}
              />
            </Row>
          ) : null}

          {id ? <Button variant="ghost" icon="trash-outline" label="Delete prayer" onPress={remove} /> : null}
        </ScrollView>
      </KeyboardAvoidingView>

      <Sheet visible={linkSheet} onClose={() => setLinkSheet(false)} title="Link a verse">
        <Field
          placeholder="Philippians 4:6"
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

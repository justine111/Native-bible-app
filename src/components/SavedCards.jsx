import React, { useEffect } from "react";
import { Image, Pressable, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import Ionicons from "../beui/Icon";
import { BText, HIGHLIGHTS, fonts, radius, space, useTheme } from "../beui";
import { formatRef } from "../data/books";
import { formatReminderTime } from "../services/prayerReminders";
import { PRAYER_CATEGORIES, localDateKey, normalizePrayer } from "../store/vigil";
import { htmlToPlainText, noteSnippet, parseNoteBody, parseTags, relativeDate } from "../utils/noteText";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

const SPRING_PRESS = { damping: 18, stiffness: 360, mass: 0.7 };
const ANSWERED = {
  bgLight: "rgba(31,157,107,0.12)",
  bgDark: "rgba(95,211,160,0.16)",
  light: "#1F7A55",
  dark: "#5FD3A0",
};

// A small rounded label: icon plus text, used for verse, reminder and status.
function Badge({ icon, label, color, background }) {
  const t = useTheme();
  const fg = color || t.inkSoft;
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        height: 24,
        paddingHorizontal: 8,
        borderRadius: 8,
        backgroundColor: background || t.surfaceAlt,
      }}
    >
      {icon ? <Ionicons name={icon} size={12} color={fg} strokeWidth={2} /> : null}
      <BText variant="caption" color={fg} numberOfLines={1} style={{ fontFamily: fonts.uiSemibold, fontSize: 11.5 }}>
        {label}
      </BText>
    </View>
  );
}

function MiniProgress({ done, total }) {
  const t = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={`${done} of ${total} checklist items done`}
      style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
    >
      <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: t.surfaceAlt, overflow: "hidden" }}>
        <View
          style={{
            width: `${total ? (done / total) * 100 : 0}%`,
            height: 4,
            borderRadius: 2,
            backgroundColor: done === total ? t.accent : t.inkSoft,
          }}
        />
      </View>
      <BText variant="caption" soft style={{ fontFamily: fonts.uiSemibold, fontSize: 11.5 }}>
        {done}/{total}
      </BText>
    </View>
  );
}

// A photo from the note or prayer. A small count shows when there are more.
function Photo({ images, width, height, style }) {
  const t = useTheme();
  const first = images?.[0]?.uri;
  if (!first) return null;
  const extra = images.length - 1;
  return (
    <View style={[{ width, height, backgroundColor: t.surfaceAlt, overflow: "hidden" }, style]}>
      <Image source={{ uri: first }} resizeMode="cover" style={{ width: "100%", height: "100%" }} />
      {extra > 0 ? (
        <View
          style={{
            position: "absolute",
            right: 6,
            bottom: 6,
            height: 20,
            paddingHorizontal: 6,
            borderRadius: 10,
            justifyContent: "center",
            backgroundColor: "rgba(16,24,40,0.65)",
          }}
        >
          <BText variant="caption" color="#FFFFFF" style={{ fontFamily: fonts.uiSemibold, fontSize: 11 }}>
            +{extra}
          </BText>
        </View>
      ) : null}
    </View>
  );
}

function usePressScale(reduced) {
  const scale = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return {
    style,
    handlers: {
      onPressIn: () => {
        if (!reduced) scale.value = withSpring(0.982, SPRING_PRESS);
      },
      onPressOut: () => {
        if (!reduced) scale.value = withSpring(1, SPRING_PRESS);
      },
    },
  };
}

// A note card. compact: a list row with the photo on the left. Otherwise a tile with the photo on top.
export function NoteCard({ note, onPress, compact = true, reduced = false }) {
  const t = useTheme();
  const press = usePressScale(reduced);
  const { text, todos } = parseNoteBody(note.body);
  const plainText = htmlToPlainText(text);
  const tags = parseTags(note.tags);
  const swatch = HIGHLIGHTS.find((h) => h.id === note.color);
  const doneCount = todos.filter((x) => x.checked).length;
  const hasPhoto = !!note.images?.[0]?.uri;
  const title = note.title || (plainText ? noteSnippet(plainText, 48) : "Untitled note");

  return (
    <AnimatedPressable
      onPress={onPress}
      {...press.handlers}
      accessibilityRole="button"
      accessibilityLabel={`Note: ${note.title || "Untitled"}`}
      style={[
        press.style,
        {
          backgroundColor: t.surface,
          borderRadius: radius.md,
          borderWidth: 1,
          borderColor: t.line,
          overflow: "hidden",
        },
      ]}
    >
      {!compact && hasPhoto ? <Photo images={note.images} width="100%" height={132} /> : null}

      <View style={{ flexDirection: "row", gap: space.md, padding: space.md, alignItems: "flex-start" }}>
        {compact && hasPhoto ? <Photo images={note.images} width={68} height={68} style={{ borderRadius: 12 }} /> : null}

        <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            {swatch ? (
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: swatch.color }} />
            ) : null}
            <BText variant="heading" numberOfLines={1} style={{ flex: 1, fontSize: 16, lineHeight: 22 }}>
              {title}
            </BText>
            {note.pinned ? <Ionicons name="pin" size={13} color={t.accent} /> : null}
            <BText variant="caption" soft style={{ fontSize: 11.5 }}>
              {relativeDate(note.updated_at)}
            </BText>
          </View>

          {plainText ? (
            <BText
              variant="caption"
              numberOfLines={compact ? 2 : 4}
              style={{ color: t.inkSoft, lineHeight: 19, fontSize: 13.5 }}
            >
              {noteSnippet(plainText, compact ? 120 : 200)}
            </BText>
          ) : null}

          {note.book || todos.length || tags.length ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm, flexWrap: "wrap" }}>
              {note.book ? (
                <Badge
                  icon="book-outline"
                  label={formatRef(note.book, note.chapter, note.verse)}
                  color={t.accent}
                  background={t.accentSoft}
                />
              ) : null}
              {todos.length ? <MiniProgress done={doneCount} total={todos.length} /> : null}
              {tags.length ? (
                <BText variant="caption" soft numberOfLines={1} style={{ flexShrink: 1, fontSize: 12 }}>
                  {tags
                    .slice(0, 2)
                    .map((x) => `#${x}`)
                    .join("  ")}
                </BText>
              ) : null}
            </View>
          ) : null}
        </View>
      </View>
    </AnimatedPressable>
  );
}

// The last seven days as small dots: filled when you prayed that day, ringed for today.
function WeekDots({ prayedDates, color }) {
  const t = useTheme();
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    return { key: localDateKey(d), today: i === 6 };
  });
  return (
    <View style={{ flexDirection: "row", gap: 4 }} accessibilityLabel={`Prayed ${prayedDates.length} days`}>
      {days.map((day) => {
        const done = prayedDates.includes(day.key);
        return (
          <View
            key={day.key}
            style={{
              width: 8,
              height: 8,
              borderRadius: 4,
              backgroundColor: done ? color : "transparent",
              borderWidth: done ? 0 : 1,
              borderColor: day.today ? color : t.line,
            }}
          />
        );
      })}
    </View>
  );
}

export function PrayerCard({ prayer, onPress, onPray, compact = true, reduced = false }) {
  const t = useTheme();
  const press = usePressScale(reduced);
  const heartScale = useSharedValue(1);
  const p = normalizePrayer(prayer);
  const category = PRAYER_CATEGORIES.find((c) => c.id === p.category) || PRAYER_CATEGORIES[3];
  const prayedToday = p.prayedDates.includes(localDateKey());
  const answeredColor = t.mode === "dark" ? ANSWERED.dark : ANSWERED.light;
  const answeredBg = t.mode === "dark" ? ANSWERED.bgDark : ANSWERED.bgLight;
  const tone = p.answered ? answeredColor : t.accent;
  const toneBg = p.answered ? answeredBg : t.accentSoft;
  const plainBody = htmlToPlainText(p.body);
  const hasPhoto = !!p.images?.[0]?.uri;

  useEffect(() => {
    if (prayedToday && !reduced) {
      heartScale.value = withSequence(withTiming(1.2, { duration: 130 }), withSpring(1, SPRING_PRESS));
    }
  }, [prayedToday, reduced, heartScale]);

  const heartStyle = useAnimatedStyle(() => ({ transform: [{ scale: heartScale.value }] }));

  return (
    <AnimatedPressable
      onPress={onPress}
      {...press.handlers}
      accessibilityRole="button"
      accessibilityLabel={`Prayer: ${p.title}${p.answered ? ", answered" : ""}`}
      style={[
        press.style,
        {
          backgroundColor: t.surface,
          borderRadius: radius.md,
          borderWidth: 1,
          borderColor: t.line,
          overflow: "hidden",
        },
      ]}
    >
      {!compact && hasPhoto ? <Photo images={p.images} width="100%" height={116} /> : null}

      <View style={{ flexDirection: "row", gap: space.md, padding: space.md, alignItems: "flex-start" }}>
        <View
          style={{
            width: 44,
            height: 44,
            borderRadius: 12,
            backgroundColor: toneBg,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Ionicons name={p.answered ? "checkmark-circle" : category.icon} size={21} color={tone} />
        </View>

        <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <BText variant="caption" color={tone} style={{ fontFamily: fonts.uiSemibold, fontSize: 12 }}>
              {p.answered ? "Answered" : category.label}
            </BText>
            {p.reminder.enabled ? (
              <>
                <BText variant="caption" soft style={{ fontSize: 12 }}>
                  {"\u00B7"}
                </BText>
                <Ionicons name="notifications-outline" size={12} color={t.inkSoft} />
                <BText variant="caption" soft style={{ fontSize: 12 }}>
                  {formatReminderTime(p.reminder.hour, p.reminder.minute)}
                </BText>
              </>
            ) : null}
          </View>

          <BText variant="heading" numberOfLines={1} style={{ fontSize: 16, lineHeight: 22 }}>
            {p.title}
          </BText>

          {plainBody ? (
            <BText
              variant="caption"
              numberOfLines={compact ? 2 : 3}
              style={{ color: t.inkSoft, lineHeight: 19, fontSize: 13.5 }}
            >
              {plainBody}
            </BText>
          ) : null}

          <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm, flexWrap: "wrap" }}>
            {p.verse ? (
              <Badge
                icon="book-outline"
                label={formatRef(p.verse.book, p.verse.chapter, p.verse.verse)}
                color={t.accent}
                background={t.accentSoft}
              />
            ) : null}
            <WeekDots prayedDates={p.prayedDates} color={p.answered ? answeredColor : t.accent} />
            <BText variant="caption" soft style={{ fontSize: 11.5 }}>
              {p.prayedDates.length} {p.prayedDates.length === 1 ? "day" : "days"}
            </BText>
          </View>
        </View>

        {compact && hasPhoto ? <Photo images={p.images} width={52} height={52} style={{ borderRadius: 12 }} /> : null}

        {onPray && !p.answered ? (
          <Animated.View style={heartStyle}>
            <Pressable
              onPress={onPray}
              disabled={prayedToday}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel={prayedToday ? "Prayed today" : "Mark prayed today"}
              style={({ pressed }) => ({
                flexDirection: "row",
                alignItems: "center",
                gap: 5,
                height: 36,
                paddingHorizontal: 12,
                borderRadius: 18,
                backgroundColor: prayedToday ? answeredBg : t.accentSoft,
                opacity: pressed ? 0.85 : 1,
              })}
            >
              <Ionicons
                name={prayedToday ? "checkmark" : "heart-outline"}
                size={16}
                color={prayedToday ? answeredColor : t.accent}
                strokeWidth={2.25}
              />
              <BText
                variant="label"
                color={prayedToday ? answeredColor : t.accent}
                style={{ fontSize: 13 }}
              >
                {prayedToday ? "Prayed" : "Pray"}
              </BText>
            </Pressable>
          </Animated.View>
        ) : null}
      </View>
    </AnimatedPressable>
  );
}
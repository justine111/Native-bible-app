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
        borderRadius: radius.sm,
        backgroundColor: background || t.surfaceAlt,
      }}
    >
      {icon ? <Ionicons name={icon} size={12} color={fg} /> : null}
      <BText variant="caption" color={fg} numberOfLines={1} style={{ fontFamily: fonts.uiSemibold, fontSize: 11.5 }}>
        {label}
      </BText>
    </View>
  );
}

function MiniProgress({ done, total }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <View style={{ width: 42, height: 4, borderRadius: 2, backgroundColor: t.surfaceAlt, overflow: "hidden" }}>
        <View
          style={{
            width: `${total ? (done / total) * 100 : 0}%`,
            height: 4,
            backgroundColor: done === total ? t.accent : t.inkSoft,
          }}
        />
      </View>
      <BText variant="caption" soft style={{ fontSize: 11.5 }}>
        {done}/{total}
      </BText>
    </View>
  );
}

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
            paddingHorizontal: 6,
            height: 20,
            borderRadius: 10,
            justifyContent: "center",
            backgroundColor: "rgba(16,24,40,0.7)",
          }}
        >
          <BText variant="caption" color="#FFFFFF" style={{ fontSize: 11 }}>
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
      onPressIn: () => !reduced && (scale.value = withSpring(0.982, SPRING_PRESS)),
      onPressOut: () => !reduced && (scale.value = withSpring(1, SPRING_PRESS)),
    },
  };
}

export function NoteCard({ note, onPress, compact = true, reduced = false }) {
  const t = useTheme();
  const press = usePressScale(reduced);
  const { text, todos } = parseNoteBody(note.body);
  const plainText = htmlToPlainText(text);
  const tags = parseTags(note.tags);
  const swatch = HIGHLIGHTS.find((h) => h.id === note.color);
  const cardFill = swatch ? highlightFill(note.color, t.mode) : t.surface;
  const doneCount = todos.filter((x) => x.checked).length;
  const hasPhoto = !!note.images?.[0]?.uri;
  const title = note.title || (plainText ? noteSnippet(plainText, 48) : "Untitled note");

  return (
    <AnimatedPressable
      onPress={onPress}
      {...press.handlers}
      accessibilityRole="button"
      style={[
        press.style,
        {
          backgroundColor: cardFill,
          borderRadius: radius.md,
          borderWidth: 1,
          borderColor: swatch ? swatch.color : t.line,
          overflow: "hidden",
        },
      ]}
    >
      {!compact && hasPhoto ? <Photo images={note.images} width="100%" height={132} /> : null}
      <View style={{ flexDirection: "row", gap: space.md, padding: space.md, alignItems: "flex-start" }}>
        {compact && hasPhoto ? <Photo images={note.images} width={64} height={64} style={{ borderRadius: radius.sm }} /> : null}
        <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <BText variant="heading" numberOfLines={1} style={{ flex: 1, fontSize: 16 }}>
              {title}
            </BText>
            {note.pinned ? <Ionicons name="pin" size={13} color={t.accent} /> : null}
            <BText variant="caption" soft style={{ fontSize: 11.5 }}>
              {relativeDate(note.updated_at)}
            </BText>
          </View>
          {plainText ? (
            <BText variant="caption" soft numberOfLines={compact ? 2 : 4} style={{ lineHeight: 19 }}>
              {noteSnippet(plainText, compact ? 120 : 200)}
            </BText>
          ) : null}
          {note.book || todos.length || tags.length ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: space.xs, flexWrap: "wrap" }}>
              {note.book ? (
                <Badge
                  icon="book-outline"
                  label={formatRef(note.book, note.chapter, note.verse, note.end_verse)}
                  color={t.accent}
                  background={t.accentSoft}
                />
              ) : null}
              {todos.length ? <MiniProgress done={doneCount} total={todos.length} /> : null}
              {tags.slice(0, 2).map((tag) => (
                <BText key={tag} variant="caption" soft style={{ fontSize: 12 }}>
                  #{tag}
                </BText>
              ))}
            </View>
          ) : null}
        </View>
      </View>
    </AnimatedPressable>
  );
}

function WeekDots({ prayedDates, color }) {
  const t = useTheme();
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    return { key: localDateKey(d), today: i === 6 };
  });
  return (
    <View style={{ flexDirection: "row", gap: 4 }}>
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
      heartScale.value = withSequence(withTiming(1.18, { duration: 120 }), withSpring(1, SPRING_PRESS));
    }
  }, [prayedToday, reduced, heartScale]);

  const heartStyle = useAnimatedStyle(() => ({ transform: [{ scale: heartScale.value }] }));

  return (
    <AnimatedPressable
      onPress={onPress}
      {...press.handlers}
      accessibilityRole="button"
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
            width: 42,
            height: 42,
            borderRadius: radius.sm,
            backgroundColor: toneBg,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Ionicons name={p.answered ? "checkmark-circle" : category.icon} size={20} color={tone} />
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <BText variant="caption" color={tone} style={{ fontFamily: fonts.uiSemibold }}>
              {p.answered ? "Answered" : category.label}
            </BText>
            {p.reminder.enabled ? (
              <BText variant="caption" soft>
                · {formatReminderTime(p.reminder.hour, p.reminder.minute)}
              </BText>
            ) : null}
          </View>
          <BText variant="heading" numberOfLines={1} style={{ fontSize: 16 }}>
            {p.title}
          </BText>
          {plainBody ? (
            <BText variant="caption" soft numberOfLines={compact ? 2 : 3} style={{ lineHeight: 19 }}>
              {plainBody}
            </BText>
          ) : null}
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.xs, flexWrap: "wrap" }}>
            {p.verse ? (
              <Badge
                icon="book-outline"
                label={formatRef(p.verse.book, p.verse.chapter, p.verse.verse, p.verse.endVerse)}
                color={t.accent}
                background={t.accentSoft}
              />
            ) : null}
            <WeekDots prayedDates={p.prayedDates} color={tone} />
            <BText variant="caption" soft style={{ fontSize: 11.5 }}>
              {p.prayedDates.length}d
            </BText>
          </View>
        </View>
        {onPray && !p.answered ? (
          <Animated.View style={heartStyle}>
            <Pressable
              onPress={onPray}
              disabled={prayedToday}
              hitSlop={6}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 4,
                height: 34,
                paddingHorizontal: 11,
                borderRadius: radius.pill,
                backgroundColor: prayedToday ? answeredBg : t.accentSoft,
              }}
            >
              <Ionicons
                name={prayedToday ? "checkmark" : "heart-outline"}
                size={15}
                color={prayedToday ? answeredColor : t.accent}
              />
              <BText variant="label" color={prayedToday ? answeredColor : t.accent} style={{ fontSize: 12.5 }}>
                {prayedToday ? "Done" : "Pray"}
              </BText>
            </Pressable>
          </Animated.View>
        ) : null}
      </View>
    </AnimatedPressable>
  );
}
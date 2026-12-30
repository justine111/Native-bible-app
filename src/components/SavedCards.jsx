import React from 'react';
import { Image, Pressable, View } from 'react-native';
import Ionicons from '../beui/Icon';
import { BText, HIGHLIGHTS, IconButton, fonts, radius, space, useTheme } from '../beui';
import { formatRef } from '../data/books';
import { PRAYER_CATEGORIES, localDateKey, normalizePrayer } from '../store/vigil';
import { htmlToPlainText, noteSnippet, parseNoteBody, parseTags, relativeDate } from '../utils/noteText';

function VerseLink({ book, chapter, verse }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start' }}>
      <Ionicons name="book-outline" size={14} color={t.accent} />
      <BText variant="caption" color={t.accent} style={{ fontFamily: fonts.uiSemibold, fontSize: 12.5 }}>
        {formatRef(book, chapter, verse)}
      </BText>
    </View>
  );
}

// A note in the two-column grid: a white card with a short color bar on top when the note has a color.
export function NoteCard({ note, onPress }) {
  const t = useTheme();
  const { text, todos } = parseNoteBody(note.body);
  const plainText = htmlToPlainText(text);
  const tags = parseTags(note.tags);
  const swatch = HIGHLIGHTS.find((h) => h.id === note.color);
  const shown = todos.slice(0, 3);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Note: ${note.title || 'Untitled'}`}
      style={({ pressed }) => ({
        backgroundColor: pressed ? t.surfaceAlt : t.surface,
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: t.line,
        padding: space.md,
        gap: space.sm,
      })}
    >
      {swatch ? (
        <View style={{ width: 32, height: 4, borderRadius: 2, backgroundColor: swatch.color }} />
      ) : null}
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 6 }}>
        <BText variant="heading" numberOfLines={2} style={{ flex: 1, fontSize: 16, lineHeight: 21 }}>
          {note.title || (plainText ? noteSnippet(text, 40) : 'Untitled note')}
        </BText>
        {note.pinned ? <Ionicons name="pin" size={14} color={t.inkSoft} style={{ marginTop: 3 }} /> : null}
      </View>
      {plainText && note.title ? (
        <BText variant="caption" numberOfLines={5} style={{ color: t.ink, lineHeight: 19, fontSize: 13.5, opacity: 0.85 }}>
          {noteSnippet(text, 160)}
        </BText>
      ) : null}
      {note.images?.[0]?.uri ? (
        <Image source={{ uri: note.images[0].uri }} style={{ width: '100%', height: 96, borderRadius: radius.sm }} resizeMode="cover" />
      ) : null}
      {shown.length ? (
        <View style={{ gap: 6 }}>
          {shown.map((todo, i) => (
            <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Ionicons
                name={todo.checked ? 'checkmark-circle' : 'ellipse-outline'}
                size={16}
                color={todo.checked ? t.accent : t.inkSoft}
              />
              <BText
                variant="caption"
                numberOfLines={1}
                style={{
                  flex: 1,
                  color: todo.checked ? t.inkSoft : t.ink,
                  textDecorationLine: todo.checked ? 'line-through' : 'none',
                }}
              >
                {todo.text}
              </BText>
            </View>
          ))}
          {todos.length > shown.length ? (
            <BText variant="caption" soft>
              +{todos.length - shown.length} more
            </BText>
          ) : null}
        </View>
      ) : null}
      {note.book ? <VerseLink book={note.book} chapter={note.chapter} verse={note.verse} /> : null}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 6 }}>
        <BText variant="caption" soft numberOfLines={1} style={{ flex: 1, fontSize: 12 }}>
          {tags.slice(0, 2).map((x) => `#${x}`).join('  ')}
        </BText>
        <BText variant="caption" soft style={{ fontSize: 12 }}>
          {relativeDate(note.updated_at)}
        </BText>
      </View>
    </Pressable>
  );
}

const ANSWERED = { bgLight: 'rgba(31,157,107,0.12)', bgDark: 'rgba(95,211,160,0.16)', light: '#1F7A55', dark: '#5FD3A0' };

export function PrayerCard({ prayer, onPress, onPray }) {
  const t = useTheme();
  const p = normalizePrayer(prayer);
  const category = PRAYER_CATEGORIES.find((c) => c.id === p.category) || PRAYER_CATEGORIES[3];
  const prayedToday = p.prayedDates.includes(localDateKey());
  const answeredColor = t.mode === 'dark' ? ANSWERED.dark : ANSWERED.light;
  const badgeBg = p.answered ? (t.mode === 'dark' ? ANSWERED.bgDark : ANSWERED.bgLight) : t.accentSoft;
  const badgeFg = p.answered ? answeredColor : t.accent;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Prayer: ${p.title}${p.answered ? ', answered' : ''}`}
      style={({ pressed }) => ({
        backgroundColor: pressed ? t.surfaceAlt : t.surface,
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: t.line,
        padding: space.md,
        gap: space.sm,
      })}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <View
          style={{
            width: 40,
            height: 40,
            borderRadius: 10,
            backgroundColor: badgeBg,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name={p.answered ? 'checkmark-circle' : category.icon} size={20} color={badgeFg} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <BText variant="caption" color={badgeFg} style={{ fontFamily: fonts.uiSemibold, fontSize: 12 }}>
            {p.answered ? 'Answered' : category.label}
          </BText>
          <BText variant="heading" numberOfLines={1}>
            {p.title}
          </BText>
        </View>
        {onPray && !p.answered ? (
          <IconButton
            icon={prayedToday ? 'heart' : 'heart-outline'}
            label={prayedToday ? 'Prayed today' : 'Mark prayed today'}
            color={prayedToday ? t.rose : t.inkSoft}
            onPress={onPray}
          />
        ) : null}
      </View>
      {htmlToPlainText(p.body) ? (
        <BText variant="caption" numberOfLines={2} style={{ color: t.ink, lineHeight: 19, fontSize: 13.5, opacity: 0.85 }}>
          {htmlToPlainText(p.body)}
        </BText>
      ) : null}
      {p.images?.[0]?.uri ? (
        <Image source={{ uri: p.images[0].uri }} style={{ width: '100%', height: 110, borderRadius: radius.sm }} resizeMode="cover" />
      ) : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, flexWrap: 'wrap' }}>
        {p.verse ? <VerseLink book={p.verse.book} chapter={p.verse.chapter} verse={p.verse.verse} /> : null}
        <BText variant="caption" soft style={{ fontSize: 12 }}>
          Prayed {p.prayedDates.length} {p.prayedDates.length === 1 ? 'day' : 'days'}
        </BText>
        {p.reminder.enabled ? <Ionicons name="notifications-outline" size={14} color={t.inkSoft} /> : null}
      </View>
    </Pressable>
  );
}
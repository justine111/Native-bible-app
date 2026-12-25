import React from 'react';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BText, IconButton, fonts, highlightFill, radius, space, useTheme } from '../beui';
import { formatRef } from '../data/books';
import { PRAYER_CATEGORIES, localDateKey, normalizePrayer } from '../store/vigil';
import { noteSnippet, parseNoteBody, parseTags, relativeDate } from '../utils/noteText';

function VerseChip({ book, chapter, verse, color }) {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        alignSelf: 'flex-start',
        height: 26,
        paddingHorizontal: 10,
        borderRadius: radius.pill,
        backgroundColor: 'rgba(255,255,255,0.18)',
        borderWidth: 1,
        borderColor: 'rgba(127,127,127,0.25)',
      }}
    >
      <Ionicons name="book-outline" size={12} color={color} />
      <BText variant="caption" color={color} style={{ fontSize: 12, fontWeight: '700' }}>
        {formatRef(book, chapter, verse)}
      </BText>
    </View>
  );
}

// A note in the two-column grid. Tinted when the note has a color.
export function NoteCard({ note, onPress }) {
  const t = useTheme();
  const { text, todos } = parseNoteBody(note.body);
  const tags = parseTags(note.tags);
  const tinted = !!note.color;
  const bg = tinted ? highlightFill(note.color, t.mode) : t.surface;
  const shown = todos.slice(0, 3);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Note: ${note.title || 'Untitled'}`}
      style={({ pressed }) => ({
        backgroundColor: bg,
        borderRadius: 22,
        borderWidth: 1,
        borderColor: tinted ? 'transparent' : t.line,
        padding: space.md,
        gap: 8,
        opacity: pressed ? 0.9 : 1,
      })}
    >
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 6 }}>
        <BText
          numberOfLines={2}
          style={{ flex: 1, fontFamily: fonts.heading, fontSize: 17, lineHeight: 22, color: t.ink }}
        >
          {note.title || (text ? noteSnippet(text, 40) : 'Untitled note')}
        </BText>
        {note.pinned ? <Ionicons name="pin" size={14} color={t.inkSoft} style={{ marginTop: 4 }} /> : null}
      </View>
      {text && note.title ? (
        <BText variant="caption" numberOfLines={5} style={{ color: t.ink, lineHeight: 19, fontSize: 13 }}>
          {noteSnippet(text, 160)}
        </BText>
      ) : null}
      {shown.length ? (
        <View style={{ gap: 5 }}>
          {shown.map((todo, i) => (
            <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Ionicons
                name={todo.checked ? 'checkbox' : 'square-outline'}
                size={16}
                color={todo.checked ? t.accent : t.inkSoft}
              />
              <BText
                variant="caption"
                numberOfLines={1}
                style={{
                  flex: 1,
                  color: t.ink,
                  textDecorationLine: todo.checked ? 'line-through' : 'none',
                  opacity: todo.checked ? 0.6 : 1,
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
      {note.book ? <VerseChip book={note.book} chapter={note.chapter} verse={note.verse} color={t.accent} /> : null}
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

const ANSWERED = { bgLight: 'rgba(64,129,106,0.14)', bgDark: 'rgba(159,209,182,0.16)', light: '#2F6B55', dark: '#9FD1B6' };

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
        backgroundColor: t.surface,
        borderRadius: 22,
        borderWidth: 1,
        borderColor: p.answered ? answeredColor : t.line,
        padding: space.md,
        gap: 10,
        opacity: pressed ? 0.92 : 1,
      })}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <View
          style={{
            width: 44,
            height: 44,
            borderRadius: 22,
            backgroundColor: badgeBg,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name={p.answered ? 'checkmark-circle' : category.icon} size={22} color={badgeFg} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <BText variant="caption" color={badgeFg} style={{ fontWeight: '700' }}>
            {p.answered ? 'Answered' : category.label}
          </BText>
          <BText numberOfLines={1} style={{ fontFamily: fonts.heading, fontSize: 17, lineHeight: 23, color: t.ink }}>
            {p.title}
          </BText>
        </View>
        {onPray && !p.answered ? (
          <IconButton
            icon={prayedToday ? 'heart' : 'heart-outline'}
            label={prayedToday ? 'Prayed today' : 'Mark prayed today'}
            color={prayedToday ? t.rose : t.inkSoft}
            variant="outline"
            onPress={onPray}
          />
        ) : null}
      </View>
      {p.body ? (
        <BText variant="caption" numberOfLines={2} style={{ color: t.ink, lineHeight: 19, fontSize: 13 }}>
          {p.body}
        </BText>
      ) : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' }}>
        {p.verse ? <VerseChip book={p.verse.book} chapter={p.verse.chapter} verse={p.verse.verse} color={t.accent} /> : null}
        <BText variant="caption" soft>
          Prayed {p.prayedDates.length} {p.prayedDates.length === 1 ? 'day' : 'days'}
        </BText>
        {p.reminder.enabled ? <Ionicons name="notifications-outline" size={14} color={t.inkSoft} /> : null}
      </View>
    </Pressable>
  );
}

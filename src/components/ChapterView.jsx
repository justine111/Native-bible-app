import React, { memo, useCallback, useEffect, useRef } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BText, Button, fonts, highlightFill, space, useTheme } from '../beui';
import { getBook, stepChapter } from '../data/books';

const Verse = memo(function Verse({ item, fill, current, bookmarked, hasNote, memorized, scale, onPress }) {
  const t = useTheme();
  const size = 18 * scale;
  const background = fill !== 'transparent' ? fill : current ? t.accentSoft : 'transparent';
  return (
    <Pressable
      onPress={() => onPress(item)}
      accessibilityRole="button"
      accessibilityLabel={`Verse ${item.verse}. ${item.text}`}
      style={{
        flexDirection: 'row',
        alignItems: 'flex-start',
        paddingVertical: 6,
        paddingLeft: space.lg - 3,
        paddingRight: space.lg,
        borderLeftWidth: 3,
        borderLeftColor: current ? t.accent : 'transparent',
        backgroundColor: background,
      }}
    >
      <Text
        style={{
          flex: 1,
          color: t.ink,
          fontFamily: fonts.scripture,
          fontSize: size,
          lineHeight: size * 1.62,
        }}
      >
        <Text
          style={{
            color: t.accent,
            fontFamily: fonts.scriptureBold,
            fontSize: size * 0.62,
          }}
        >
          {item.verse}
          {'\u2002'}
        </Text>
        {item.text}
      </Text>
      <View style={{ width: 20, alignItems: 'center', gap: 4, paddingTop: 6 }}>
        {bookmarked ? <Ionicons name="bookmark" size={14} color={t.accent} /> : null}
        {hasNote ? <Ionicons name="document-text" size={14} color={t.inkSoft} /> : null}
        {memorized ? <Ionicons name="school" size={14} color={t.accent} /> : null}
      </View>
    </Pressable>
  );
});

function ChapterHeading({ book, chapter, versionAbbr, count }) {
  const t = useTheme();
  const b = getBook(book);
  return (
    <View style={{ paddingHorizontal: space.xl, paddingTop: space.xl, paddingBottom: space.lg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <View style={{ width: 22, height: 2, borderRadius: 1, backgroundColor: t.accentWarm }} />
        <BText variant="caption" soft style={{ letterSpacing: 1.2, textTransform: 'uppercase' }}>
          {b.name}
        </BText>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.md, marginTop: space.xs }}>
        <Text
          style={{
            color: t.accent,
            fontFamily: fonts.scriptureBold,
            fontSize: 64,
            lineHeight: 70,
            letterSpacing: -1.5,
          }}
        >
          {chapter}
        </Text>
        <View style={{ paddingBottom: 10, gap: 2 }}>
          <BText variant="label" accent>CHAPTER</BText>
          <BText variant="caption" soft>
            {versionAbbr} {'\u2022'} {count} verses
          </BText>
        </View>
      </View>
    </View>
  );
}

function ChapterFooter({ book, chapter, onGo, copyright }) {
  const prev = stepChapter(book, chapter, -1);
  const next = stepChapter(book, chapter, 1);
  const label = (p) => `${getBook(p.book).abbr} ${p.chapter}`;
  return (
    <View>
      {copyright ? (
        <BText variant="caption" soft style={{ paddingHorizontal: space.lg, paddingTop: space.md }}>
          {copyright}
        </BText>
      ) : null}
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          padding: space.lg,
          paddingBottom: space.xxl,
          gap: space.md,
        }}
      >
        {prev ? (
          <Button variant="soft" icon="chevron-back" label={label(prev)} onPress={() => onGo(prev)} />
        ) : (
          <View />
        )}
        {next ? (
          <Button variant="soft" icon="chevron-forward" label={label(next)} onPress={() => onGo(next)} />
        ) : (
          <View />
        )}
      </View>
    </View>
  );
}

export default function ChapterView({
  book,
  chapter,
  versionAbbr,
  copyright,
  verses,
  highlights,
  bookmarks,
  memorizedVerses,
  noteVerses,
  fontScale,
  currentIndex,
  focusVerse,
  onVersePress,
  onGoChapter,
}) {
  const t = useTheme();
  const listRef = useRef(null);

  const scrollTo = useCallback((index) => {
    if (index == null || index < 0 || !listRef.current) return;
    try {
      listRef.current.scrollToIndex({ index, viewPosition: 0.25, animated: true });
    } catch (e) {
      // onScrollToIndexFailed handles rows that have not been measured yet
    }
  }, []);

  useEffect(() => {
    if (currentIndex != null && currentIndex >= 0) scrollTo(currentIndex);
  }, [currentIndex, scrollTo]);

  useEffect(() => {
    if (!focusVerse || !verses.length) return;
    const i = verses.findIndex((v) => v.verse === focusVerse);
    if (i >= 0) setTimeout(() => scrollTo(i), 80);
  }, [focusVerse, verses, scrollTo]);

  const renderItem = useCallback(
    ({ item, index }) => (
      <Verse
        item={item}
        fill={highlightFill(highlights[item.verse], t.mode)}
        current={currentIndex === index}
        bookmarked={bookmarks.has(item.verse)}
        memorized={memorizedVerses.has(item.verse)}
        hasNote={noteVerses.has(item.verse)}
        scale={fontScale}
        onPress={onVersePress}
      />
    ),
    [highlights, bookmarks, memorizedVerses, noteVerses, currentIndex, fontScale, onVersePress, t.mode]
  );

  return (
    <FlatList
      ref={listRef}
      data={verses}
      keyExtractor={(v) => String(v.verse)}
      renderItem={renderItem}
      extraData={[highlights, bookmarks, memorizedVerses, noteVerses, currentIndex, fontScale, t.mode]}
      ListHeaderComponent={
        <ChapterHeading book={book} chapter={chapter} versionAbbr={versionAbbr} count={verses.length} />
      }
      ListFooterComponent={<ChapterFooter book={book} chapter={chapter} onGo={onGoChapter} copyright={copyright} />}
      onScrollToIndexFailed={(info) => {
        setTimeout(() => scrollTo(Math.min(info.index, verses.length - 1)), 120);
      }}
      initialNumToRender={20}
      windowSize={9}
      showsVerticalScrollIndicator={false}
      style={{
        flex: 1,
        backgroundColor: t.surface,
      }}
    />
  );
}

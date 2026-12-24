import React, { memo, useCallback, useEffect, useRef } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeIn } from 'react-native-reanimated';
import {
  BText,
  fonts,
  highlightFill,
  space,
  useTheme,
} from '../beui';
import { Button } from './vui';
import { getBook, stepChapter } from '../data/books';
import { useReducedMotionPreference } from '../hooks/use-reduced-motion';

const Verse = memo(function Verse({ item, fill, current, bookmarked, hasNote, memorized, scale, lineSpacing, scriptureFont, inkColor, accentColor, onPress }) {
  const t = useTheme();
  const fontFamily = scriptureFont === 'serif' ? fonts.fallbackSerif : scriptureFont === 'sans' ? fonts.ui : fonts.scripture;
  const boldFontFamily = scriptureFont === 'serif' ? 'serif' : scriptureFont === 'sans' ? fonts.uiSemibold : fonts.scriptureBold;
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
        borderLeftColor: current ? accentColor : 'transparent',
        backgroundColor: background,
      }}
    >
      <Text
        style={{
          flex: 1,
          color: inkColor,
          fontFamily,
          fontSize: size,
          lineHeight: size * lineSpacing,
        }}
      >
        <Text
          style={{
            color: accentColor,
            fontFamily: boldFontFamily,
            fontSize: size * 0.62,
          }}
        >
          {item.verse}
          {'\u2002'}
        </Text>
        {item.text}
      </Text>
      <View style={{ width: 20, alignItems: 'center', gap: 4, paddingTop: 6 }}>
        {bookmarked ? <Ionicons name="bookmark" size={14} color={accentColor} /> : null}
        {hasNote ? <Ionicons name="document-text" size={14} color={inkColor} /> : null}
        {memorized ? <Ionicons name="school" size={14} color={accentColor} /> : null}
      </View>
    </Pressable>
  );
});

function ChapterHeading({ book, chapter, versionAbbr, count, backgroundColor, inkColor, accentColor }) {
  const t = useTheme();
  const b = getBook(book);
  return (
    <View style={{ paddingHorizontal: space.xl, paddingTop: space.xl, paddingBottom: space.lg, backgroundColor }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <View style={{ width: 22, height: 2, borderRadius: 1, backgroundColor: t.accentWarm }} />
        <BText variant="caption" color={inkColor} style={{ letterSpacing: 1.2, textTransform: 'uppercase' }}>
          {b.name}
        </BText>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.md, marginTop: space.xs }}>
        <Text
          style={{
            color: accentColor,
            fontFamily: fonts.scriptureBold,
            fontSize: 64,
            lineHeight: 70,
            letterSpacing: -1.5,
          }}
        >
          {chapter}
        </Text>
        <View style={{ paddingBottom: 10, gap: 2 }}>
          <BText variant="label" color={accentColor}>CHAPTER</BText>
          <BText variant="caption" color={inkColor}>
            {versionAbbr} {'\u2022'} {count} verses
          </BText>
        </View>
      </View>
    </View>
  );
}

function ChapterFooter({ book, chapter, onGo, copyright, backgroundColor, inkColor }) {
  const prev = stepChapter(book, chapter, -1);
  const next = stepChapter(book, chapter, 1);
  const label = (p) => `${getBook(p.book).abbr} ${p.chapter}`;
  return (
    <View style={{ backgroundColor }}>
      {copyright ? (
        <BText variant="caption" color={inkColor} style={{ paddingHorizontal: space.lg, paddingTop: space.md }}>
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
          <Button variant="outline" icon="chevron-back" label={label(prev)} onPress={() => onGo(prev)} style={{ flex: 1 }} />
        ) : (
          <View style={{ flex: 1 }} />
        )}
        {next ? (
          <Button variant="outline" icon="chevron-forward" label={label(next)} onPress={() => onGo(next)} style={{ flex: 1 }} />
        ) : (
          <View style={{ flex: 1 }} />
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
  lineSpacing,
  scriptureFont,
  paragraphMode,
  readingTheme,
  currentIndex,
  focusVerse,
  onVersePress,
  onGoChapter,
  onScroll,
}) {
  const t = useTheme();
  const reducedMotion = useReducedMotionPreference();
  const listRef = useRef(null);
  const readingColors = readingTheme === 'sepia'
    ? { background: t.mode === 'dark' ? '#241F17' : '#F3E8D2', ink: t.mode === 'dark' ? '#E9DCC6' : '#3D3328', accent: t.mode === 'dark' ? '#E6C98C' : '#805B2A' }
    : readingTheme === 'amoled'
      ? { background: '#000000', ink: '#F4F4F4', accent: '#F2C766' }
      : { background: t.surface, ink: t.ink, accent: t.accent };
  const scriptureFontFamily = scriptureFont === 'serif'
    ? fonts.fallbackSerif
    : scriptureFont === 'sans'
      ? fonts.ui
      : fonts.scripture;
  const scriptureFontBold = scriptureFont === 'serif'
    ? 'serif'
    : scriptureFont === 'sans'
      ? fonts.uiSemibold
      : fonts.scriptureBold;
  const listData = paragraphMode ? [verses] : verses;

  const scrollTo = useCallback((index) => {
    if (index == null || index < 0 || !listRef.current) return;
    try {
      listRef.current.scrollToIndex({ index: paragraphMode ? 0 : index, viewPosition: 0.25, animated: true });
    } catch (e) {
      // onScrollToIndexFailed handles rows that have not been measured yet
    }
  }, [paragraphMode]);

  useEffect(() => {
    if (currentIndex != null && currentIndex >= 0) scrollTo(currentIndex);
  }, [currentIndex, scrollTo]);

  useEffect(() => {
    if (!focusVerse || !verses.length) return;
    const i = paragraphMode ? 0 : verses.findIndex((v) => v.verse === focusVerse);
    if (i >= 0) setTimeout(() => scrollTo(i), 80);
  }, [focusVerse, verses, scrollTo, paragraphMode]);

  const renderItem = useCallback(
    ({ item, index }) => {
      if (paragraphMode) {
        const size = 18 * fontScale;
        return (
          <Text style={{ paddingHorizontal: space.lg, color: readingColors.ink, fontFamily: scriptureFontFamily, fontSize: size, lineHeight: size * lineSpacing }}>
            {item.map((verse, verseIndex) => {
              const isCurrent = currentIndex === verseIndex;
              const fill = highlightFill(highlights[verse.verse], t.mode);
              const backgroundColor = fill !== 'transparent' ? fill : isCurrent ? t.accentSoft : 'transparent';
              return (
                <Text
                  key={verse.verse}
                  accessibilityRole="button"
                  accessibilityLabel={`Verse ${verse.verse}. ${verse.text}`}
                  onPress={() => onVersePress(verse)}
                  style={{ backgroundColor, color: readingColors.ink }}
                >
                  <Text style={{ color: readingColors.accent, fontFamily: scriptureFontBold, fontSize: size * 0.62 }}>
                    {verse.verse}{'\u2002'}
                  </Text>
                  {verse.text}{' '}
                  {bookmarks.has(verse.verse) || noteVerses.has(verse.verse) || memorizedVerses.has(verse.verse) ? (
                    <Text style={{ color: readingColors.accent, fontSize: size * 0.68 }}>
                      {bookmarks.has(verse.verse) ? '▪' : ''}
                      {noteVerses.has(verse.verse) ? '†' : ''}
                      {memorizedVerses.has(verse.verse) ? '★' : ''}
                    </Text>
                  ) : null}
                </Text>
              );
            })}
          </Text>
        );
      }
      return (
        <Verse
          item={item}
          fill={highlightFill(highlights[item.verse], t.mode)}
          current={currentIndex === index}
          bookmarked={bookmarks.has(item.verse)}
          memorized={memorizedVerses.has(item.verse)}
          hasNote={noteVerses.has(item.verse)}
          scale={fontScale}
          lineSpacing={lineSpacing}
          scriptureFont={scriptureFont}
          inkColor={readingColors.ink}
          accentColor={readingColors.accent}
          onPress={onVersePress}
        />
      );
    },
    [paragraphMode, highlights, bookmarks, memorizedVerses, noteVerses, currentIndex, fontScale, lineSpacing, scriptureFont, onVersePress, t.mode, readingColors.ink, scriptureFontFamily, scriptureFontBold, t.accent, t.accentSoft]
  );

  return (
    <Animated.View
      key={`${book}:${chapter}`}
      entering={reducedMotion ? undefined : FadeIn.duration(220)}
      style={{ flex: 1, backgroundColor: readingColors.background }}
    >
      <FlatList
        ref={listRef}
        data={listData}
        keyExtractor={(item, index) => paragraphMode ? 'paragraph' : String(item.verse)}
        renderItem={renderItem}
        extraData={[highlights, bookmarks, memorizedVerses, noteVerses, currentIndex, fontScale, lineSpacing, scriptureFont, paragraphMode, readingTheme, t.mode]}
        ListHeaderComponent={
          <ChapterHeading book={book} chapter={chapter} versionAbbr={versionAbbr} count={verses.length} backgroundColor={readingColors.background} inkColor={readingColors.ink} accentColor={readingColors.accent} />
        }
        ListFooterComponent={<ChapterFooter book={book} chapter={chapter} onGo={onGoChapter} copyright={copyright} backgroundColor={readingColors.background} inkColor={readingColors.ink} />}
        onScrollToIndexFailed={(info) => {
          setTimeout(() => scrollTo(Math.min(info.index, paragraphMode ? 0 : verses.length - 1)), 120);
        }}
        onScroll={onScroll}
        scrollEventThrottle={100}
        initialNumToRender={20}
        windowSize={9}
        showsVerticalScrollIndicator={false}
        style={{
          flex: 1,
          backgroundColor: readingColors.background,
        }}
      />
    </Animated.View>
  );
}

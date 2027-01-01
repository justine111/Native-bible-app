import React, { memo, useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import Ionicons from "../beui/Icon";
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

const Verse = memo(function Verse({ item, fill, current, selected, selectedRange, bookmarked, hasNote, memorized, scale, lineSpacing, scriptureFont, inkColor, accentColor, onPress, onMeasureVerse }) {
  const t = useTheme();
  const rowRef = useRef(null);
  const setRowRef = useCallback((node) => {
    rowRef.current = node;
    onMeasureVerse(item.verse, node);
  }, [item.verse, onMeasureVerse]);
  const fontFamily = scriptureFont === 'serif' ? fonts.fallbackSerif : scriptureFont === 'sans' ? fonts.ui : fonts.scripture;
  const boldFontFamily = scriptureFont === 'serif' ? 'serif' : scriptureFont === 'sans' ? fonts.uiSemibold : fonts.scriptureBold;
  const size = 20 * scale;
  const isInRange = selectedRange &&
    item.verse >= Math.min(selectedRange.start, selectedRange.end) &&
    item.verse <= Math.max(selectedRange.start, selectedRange.end);
  const background = isInRange
    ? t.accentSoft
    : fill !== 'transparent'
      ? fill
      : current || selected
        ? t.accentSoft
        : 'transparent';
  return (
    <Pressable
      ref={setRowRef}
      onLayout={() => rowRef.current && onMeasureVerse(item.verse, rowRef.current)}
      onPress={(event) => onPress(item, event.nativeEvent.pageY)}
      accessibilityRole="button"
      accessibilityLabel={`Verse ${item.verse}. ${item.text}`}
      accessibilityHint="Press and hold, then drag across verses to select a passage."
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

function ChapterHeading({ book, chapter, versionAbbr, count, backgroundColor, inkColor }) {
  const b = getBook(book);
  return (
    <View style={{ paddingHorizontal: space.xl, paddingTop: space.xl, paddingBottom: space.lg, backgroundColor, gap: 4 }}>
      <BText variant="caption" color={inkColor} style={{ letterSpacing: 1.2, textTransform: 'uppercase', fontFamily: fonts.uiSemibold }}>
        {b.name}
      </BText>
      <Text style={{ color: inkColor, fontFamily: fonts.scriptureBold, fontSize: 34, lineHeight: 40, letterSpacing: -0.5 }}>
        Chapter {chapter}
      </Text>
      <BText variant="caption" color={inkColor} style={{ opacity: 0.7 }}>
        {versionAbbr} {'\u2022'} {count} verses
      </BText>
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

function touchPageY(event) {
  const touch = event.nativeEvent.touches?.[0];
  return touch?.pageY ?? event.nativeEvent.pageY;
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
  selectedVerse,
  selectedRange,
  onVersePress,
  onVerseRangeSelected,
  onGoChapter,
  onScroll,
}) {
  const t = useTheme();
  const reducedMotion = useReducedMotionPreference();
  const listRef = useRef(null);
  const verseNodes = useRef(new Map());
  const verseLayouts = useRef(new Map());
  const activeRange = useRef(null);
  const rangeTouch = useRef(null);
  const longPressTimer = useRef(null);
  const suppressVersePress = useRef(false);
  const [dragRange, setDragRange] = useState(null);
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

  const measureVerse = useCallback((verse, node) => {
    if (!node) {
      verseNodes.current.delete(verse);
      verseLayouts.current.delete(verse);
      return;
    }
    verseNodes.current.set(verse, node);
    node.measureInWindow((x, y, width, height) => {
      if (width > 0 && height > 0) {
        verseLayouts.current.set(verse, { top: y, bottom: y + height, middle: y + height / 2 });
      }
    });
  }, []);

  const measureVisibleVerses = useCallback(() => {
    verseNodes.current.forEach((node, verse) => {
      node.measureInWindow((x, y, width, height) => {
        if (width > 0 && height > 0) {
          verseLayouts.current.set(verse, { top: y, bottom: y + height, middle: y + height / 2 });
        }
      });
    });
  }, []);

  const verseAtY = useCallback((absoluteY, allowNearest = true) => {
    let closest = null;
    let distance = Infinity;
    verseLayouts.current.forEach((layout, verse) => {
      if (absoluteY >= layout.top && absoluteY <= layout.bottom) {
        closest = verse;
        distance = 0;
        return;
      }
      const nextDistance = Math.abs(absoluteY - layout.middle);
      if (nextDistance < distance) {
        closest = verse;
        distance = nextDistance;
      }
    });
    return allowNearest && distance <= 48 ? closest : null;
  }, []);

  const extendRange = useCallback((absoluteY) => {
    if (!activeRange.current) return;
    const verse = verseAtY(absoluteY);
    if (!verse || verse === activeRange.current.end) return;
    activeRange.current = { ...activeRange.current, end: verse };
    setDragRange(activeRange.current);
  }, [verseAtY]);

  const finishRange = useCallback(() => {
    const range = activeRange.current;
    activeRange.current = null;
    setDragRange(null);
    if (range) onVerseRangeSelected?.(range.start, range.end);
  }, [onVerseRangeSelected]);

  const startRangeTouch = useCallback((event) => {
    suppressVersePress.current = false;
    if (paragraphMode) return;
    const startY = touchPageY(event);
    if (!Number.isFinite(startY)) return;
    if (verseAtY(startY, false) == null) return;

    rangeTouch.current = { startY, selecting: false };
    longPressTimer.current = setTimeout(() => {
      const touch = rangeTouch.current;
      if (!touch || touch.selecting) return;
      const verse = verseAtY(touch.startY, false);
      if (verse == null) return;
      touch.selecting = true;
      activeRange.current = { start: verse, end: verse };
      setDragRange(activeRange.current);
    }, 450);
  }, [paragraphMode, verseAtY]);

  const moveRangeTouch = useCallback((event) => {
    const touch = rangeTouch.current;
    if (!touch) return;
    if (event.nativeEvent.touches && event.nativeEvent.touches.length > 1) {
      if (longPressTimer.current) clearTimeout(longPressTimer.current);
      rangeTouch.current = null;
      return;
    }

    const pageY = touchPageY(event);
    if (!Number.isFinite(pageY)) return;
    if (!touch.selecting) {
      if (Math.abs(pageY - touch.startY) > 12) {
        if (longPressTimer.current) clearTimeout(longPressTimer.current);
        rangeTouch.current = null;
      }
      return;
    }
    extendRange(pageY);
  }, [extendRange]);

  const endRangeTouch = useCallback(() => {
    if (longPressTimer.current) clearTimeout(longPressTimer.current);
    longPressTimer.current = null;
    const touch = rangeTouch.current;
    rangeTouch.current = null;
    if (!touch || !touch.selecting) return;

    suppressVersePress.current = true;
    finishRange();
  }, [finishRange]);

  const cancelRangeTouch = useCallback(() => {
    if (longPressTimer.current) clearTimeout(longPressTimer.current);
    longPressTimer.current = null;
    const touch = rangeTouch.current;
    rangeTouch.current = null;
    if (touch && touch.selecting) {
      activeRange.current = null;
      setDragRange(null);
    }
  }, []);

  const handleVersePress = useCallback((item, pageY) => {
    if (suppressVersePress.current) {
      suppressVersePress.current = false;
      return;
    }
    onVersePress(item, pageY);
  }, [onVersePress]);

  useEffect(() => () => {
    if (longPressTimer.current) clearTimeout(longPressTimer.current);
  }, []);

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
        const size = 20 * fontScale;
        return (
          <Text style={{ paddingHorizontal: space.lg, color: readingColors.ink, fontFamily: scriptureFontFamily, fontSize: size, lineHeight: size * lineSpacing }}>
            {item.map((verse, verseIndex) => {
              const isCurrent = currentIndex === verseIndex;
              const fill = highlightFill(highlights[verse.verse], t.mode);
              const isInRange = (selectedRange || dragRange) &&
                verse.verse >= Math.min((selectedRange || dragRange).start, (selectedRange || dragRange).end) &&
                verse.verse <= Math.max((selectedRange || dragRange).start, (selectedRange || dragRange).end);
              const backgroundColor = isInRange
                ? t.accentSoft
                : fill !== 'transparent'
                  ? fill
                  : isCurrent || selectedVerse === verse.verse
                    ? t.accentSoft
                    : 'transparent';
              return (
                <Text
                  key={verse.verse}
                  accessibilityRole="button"
                  accessibilityLabel={`Verse ${verse.verse}. ${verse.text}`}
                  onPress={(event) => onVersePress(verse, event.nativeEvent.pageY)}
                  onLongPress={(event) => onVersePress(verse, event.nativeEvent.pageY)}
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
          selected={selectedVerse === item.verse}
          selectedRange={dragRange || selectedRange}
          bookmarked={bookmarks.has(item.verse)}
          memorized={memorizedVerses.has(item.verse)}
          hasNote={noteVerses.has(item.verse)}
          scale={fontScale}
          lineSpacing={lineSpacing}
          scriptureFont={scriptureFont}
          inkColor={readingColors.ink}
          accentColor={readingColors.accent}
          onPress={handleVersePress}
          onMeasureVerse={measureVerse}
        />
      );
    },
    [paragraphMode, highlights, bookmarks, memorizedVerses, noteVerses, currentIndex, selectedVerse, selectedRange, dragRange, fontScale, lineSpacing, scriptureFont, onVersePress, handleVersePress, measureVerse, t.mode, readingColors.ink, scriptureFontFamily, scriptureFontBold, t.accent, t.accentSoft]
  );

  return (
    <Animated.View
      key={`${book}:${chapter}`}
      entering={reducedMotion ? undefined : FadeIn.duration(220)}
      collapsable={false}
      onTouchStartCapture={startRangeTouch}
      onTouchMoveCapture={moveRangeTouch}
      onTouchEndCapture={endRangeTouch}
      onTouchCancelCapture={cancelRangeTouch}
      onMoveShouldSetResponderCapture={() => Boolean(rangeTouch.current?.selecting)}
      onResponderMove={moveRangeTouch}
      onResponderRelease={endRangeTouch}
      onResponderTerminate={cancelRangeTouch}
      style={{ flex: 1, backgroundColor: readingColors.background }}
    >
      <FlatList
        ref={listRef}
        data={listData}
        keyExtractor={(item, index) => paragraphMode ? 'paragraph' : String(item.verse)}
        renderItem={renderItem}
        extraData={[highlights, bookmarks, memorizedVerses, noteVerses, currentIndex, selectedVerse, selectedRange, dragRange, fontScale, lineSpacing, scriptureFont, paragraphMode, readingTheme, t.mode]}
        ListHeaderComponent={
          <ChapterHeading book={book} chapter={chapter} versionAbbr={versionAbbr} count={verses.length} backgroundColor={readingColors.background} inkColor={readingColors.ink} accentColor={readingColors.accent} />
        }
        ListFooterComponent={<ChapterFooter book={book} chapter={chapter} onGo={onGoChapter} copyright={copyright} backgroundColor={readingColors.background} inkColor={readingColors.ink} />}
        onScrollToIndexFailed={(info) => {
          setTimeout(() => scrollTo(Math.min(info.index, paragraphMode ? 0 : verses.length - 1)), 120);
        }}
        onScroll={(event) => {
          measureVisibleVerses();
          onScroll?.(event);
        }}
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
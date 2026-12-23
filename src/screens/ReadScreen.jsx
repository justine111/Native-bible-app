import React, { useCallback, useEffect, useRef, useState } from "react";
import { Alert, LayoutAnimation, Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import {
  BText,
  Button,
  Chip,
  IconButton,
  MorphingModal,
  MorphingModalHeader,
  ProgressBar,
  Row,
  Screen,
  Segmented,
  Sheet,
  space,
  useTheme,
} from "../beui";
import ChapterView from "../components/ChapterView";
import NoteEditorSheet from "../components/NoteEditorSheet";
import SleepTimerSheet from "../components/SleepTimerSheet";
import VerseActionSheet from "../components/VerseActionSheet";
import { getBook, stepChapter } from "../data/books";
import { getVerseCrossReferences, setHighlight, toggleBookmark, toggleMemorizedVerse } from "../db/queries";
import { useChapter } from "../hooks/useChapter";
import { useNarration } from "../hooks/useNarration";
import { useSleepTimer } from "../hooks/useSleepTimer";
import { useVersionLoader } from "../hooks/useVersionLoader";
import { useVersions } from "../hooks/useVersions";
import { useSettings } from "../store/settings";
import { useMiniPlayer } from "../store/miniPlayer";

export default function ReadScreen({ navigation, route }) {
  const t = useTheme();
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const version = useSettings((s) => s.version);
  const position = useSettings((s) => s.position);
  const fontScale = useSettings((s) => s.fontScale);
  const lineSpacing = useSettings((s) => s.lineSpacing);
  const scriptureFont = useSettings((s) => s.scriptureFont);
  const paragraphMode = useSettings((s) => s.paragraphMode);
  const readingTheme = useSettings((s) => s.readingTheme);
  const speechRate = useSettings((s) => s.speechRate);
  const voiceId = useSettings((s) => s.voiceId);
  const voiceLanguage = useSettings((s) => s.voiceLanguage);
  const autoAdvance = useSettings((s) => s.autoAdvance);
  const setPosition = useSettings((s) => s.setPosition);
  const setVersion = useSettings((s) => s.setVersion);
  const setFontScale = useSettings((s) => s.setFontScale);
  const setReadingTheme = useSettings((s) => s.setReadingTheme);
  const setScriptureFont = useSettings((s) => s.setScriptureFont);
  const setLineSpacing = useSettings((s) => s.setLineSpacing);
  const setParagraphMode = useSettings((s) => s.setParagraphMode);
  const setMiniPlayer = useMiniPlayer((s) => s.setPlayer);
  const clearMiniPlayer = useMiniPlayer((s) => s.clearPlayer);
  const miniPlayerOwner = "bible";

  const { book, chapter } = position;
  const loader = useVersionLoader(version);
  const { versions, refresh: refreshVersions } = useVersions();
  const data = useChapter(version, book, chapter, loader.ready);

  const [focusVerse, setFocusVerse] = useState(null);
  const [target, setTarget] = useState(null);
  const [crossReferences, setCrossReferences] = useState([]);
  const [crossReferencesError, setCrossReferencesError] = useState(null);
  const [noteDraft, setNoteDraft] = useState(null);
  const [versionSheet, setVersionSheet] = useState(false);
  const [sizeSheet, setSizeSheet] = useState(false);
  const [headerCollapsed, setHeaderCollapsed] = useState(false);
  const autoPlayRef = useRef(false);
  const bookPlaylistRef = useRef(null);
  const versionPickerMaxHeight = Math.min(window.height * 0.72, 620);

  const versionInfo = versions.find((v) => v.id === version);
  const versionAbbr = versionInfo ? versionInfo.abbr : version.toUpperCase();
  const title = `${getBook(book).name}, chapter ${chapter}`;

  useEffect(() => {
    if (!target) {
      setCrossReferences([]);
      setCrossReferencesError(null);
      return undefined;
    }
    let active = true;
    setCrossReferences([]);
    setCrossReferencesError(null);
    getVerseCrossReferences(target.book, target.chapter, target.verse, version)
      .then((rows) => {
        if (active) setCrossReferences(rows);
      })
      .catch((error) => {
        if (active) setCrossReferencesError(error);
      });
    return () => {
      active = false;
    };
  }, [target?.book, target?.chapter, target?.verse, version]);

  const handleFinished = () => {
    if (bookPlaylistRef.current !== null) {
      if (book !== bookPlaylistRef.current) {
        bookPlaylistRef.current = null;
        return;
      }
      const next = stepChapter(book, chapter, 1);
      if (!next || next.book !== bookPlaylistRef.current) {
        bookPlaylistRef.current = null;
        return;
      }
      autoPlayRef.current = true;
      setPosition(next.book, next.chapter);
      return;
    }
    if (!autoAdvance) return;
    const next = stepChapter(book, chapter, 1);
    if (next) {
      autoPlayRef.current = true;
      setPosition(next.book, next.chapter);
    }
  };

  const narration = useNarration({
    verses: data.verses,
    title,
    rate: speechRate,
    voiceId,
    voiceLanguage: voiceLanguage || versionInfo?.language,
    onFinished: handleFinished,
  });
  const [timerVisible, setTimerVisible] = useState(false);
  const sleepTimer = useSleepTimer(narration.stop);
  const { stop: stopNarration, play: playNarration } = narration;

  useEffect(() => {
    if (narration.status === "idle") sleepTimer.cancel();
  }, [narration.status, sleepTimer.cancel]);

  // Jumps from Stories, Search and Saved arrive as route params.
  useEffect(() => {
    const p = route.params;
    if (!p || !p.book) return;
    setPosition(p.book, p.chapter || 1);
    setFocusVerse(p.verse || null);
    if (p.autoplay) autoPlayRef.current = true;
    if (p.playBook) bookPlaylistRef.current = p.book;
    navigation.setParams({
      book: undefined,
      chapter: undefined,
      verse: undefined,
      autoplay: undefined,
      playBook: undefined,
    });
  }, [route.params, navigation, setPosition]);

  // Any change of place stops the current narration; autoplay restarts it once the new text is in.
  useEffect(() => {
    stopNarration();
  }, [book, chapter, version, stopNarration]);

  useEffect(() => {
    if (autoPlayRef.current && !data.loading && data.verses.length) {
      autoPlayRef.current = false;
      playNarration();
    }
  }, [data.loading, data.verses, playNarration]);

  useEffect(() => {
    if (versionSheet) refreshVersions();
  }, [versionSheet, refreshVersions]);

  const goChapter = useCallback(
    (p) => {
      setFocusVerse(null);
      setPosition(p.book, p.chapter);
    },
    [setPosition],
  );

  const onVersePress = useCallback(
    (item) => setTarget({ book, chapter, verse: item.verse, text: item.text }),
    [book, chapter],
  );

  useEffect(() => {
    if (narration.status === "idle") {
      clearMiniPlayer(miniPlayerOwner);
      return undefined;
    }
    setMiniPlayer({
      status: narration.status,
      index: narration.index,
      total: data.verses.length,
      title,
      remainingSeconds: sleepTimer.remainingSeconds,
      onSetTimer: () => setTimerVisible(true),
      onToggle: () => {
        if (narration.status === "playing") narration.pause();
        else narration.play();
      },
      onPrev: () => narration.skip(-1),
      onNext: () => narration.skip(1),
      onStop: () => {
        bookPlaylistRef.current = null;
        narration.stop();
      },
    }, miniPlayerOwner);
  }, [narration.status, narration.index, narration.play, narration.pause, narration.skip, narration.stop, data.verses.length, title, sleepTimer.remainingSeconds, setTimerVisible, setMiniPlayer, clearMiniPlayer]);

  useEffect(() => () => clearMiniPlayer(miniPlayerOwner), [clearMiniPlayer]);

  const handleChapterScroll = useCallback((event) => {
    const collapsed = event.nativeEvent.contentOffset.y > 24;
    setHeaderCollapsed((previous) => {
      if (previous === collapsed) return previous;
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      return collapsed;
    });
  }, []);

  const headerActions = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
      <IconButton
        icon="search-outline"
        label="Search Scripture"
        onPress={() => navigation.navigate('Search')}
        color={t.ink}
        size={20}
      />
      <IconButton
        icon="git-compare-outline"
        label="Compare versions"
        onPress={() => navigation.navigate('Compare', { book, chapter, primaryVersion: version })}
        color={t.ink}
        size={20}
      />
      <IconButton
        icon="text"
        label="Reader appearance"
        onPress={() => setSizeSheet(true)}
        color={t.ink}
        size={20}
      />
      {narration.status === 'idle' ? (
        <Button
          small
          variant="soft"
          icon="headset"
          label="Listen"
          onPress={narration.play}
          disabled={!data.verses.length}
        />
      ) : null}
    </View>
  );

  const header = (
    <View
      style={{
        paddingHorizontal: space.lg,
        paddingTop: headerCollapsed ? space.xs : space.sm,
        paddingBottom: headerCollapsed ? space.xs : space.sm,
        gap: space.sm,
        backgroundColor: t.surface,
        borderBottomWidth: 1,
        borderBottomColor: t.line,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
        <Pressable
          onPress={() => navigation.navigate("BookPicker")}
          accessibilityRole="button"
          accessibilityLabel="Choose book and chapter"
          style={{ flex: 1, minWidth: 0 }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <BText
              variant={headerCollapsed ? "label" : "title"}
              numberOfLines={1}
              style={{ flexShrink: 1 }}
            >
              {getBook(book).name} {chapter}
            </BText>
            <Ionicons name="chevron-down" size={16} color={t.inkSoft} />
          </View>
        </Pressable>
        <Chip
          label={versionAbbr}
          selected
          onPress={() => setVersionSheet(true)}
        />
        {headerCollapsed ? headerActions : null}
      </View>
      {!headerCollapsed ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
          <BText variant="caption" soft numberOfLines={1} style={{ flex: 1 }}>
            {versionInfo?.name || "Bible version"}
          </BText>
          {headerActions}
        </View>
      ) : null}
    </View>
  );

  let body;
  if (loader.error) {
    body = (
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          padding: space.xl,
        }}
      >
        <BText variant="heading">Could not load {versionAbbr}</BText>
        <BText
          variant="body"
          soft
          style={{ textAlign: "center", marginTop: space.sm }}
        >
          {String(loader.error.message || loader.error)}
        </BText>
        <Button
          variant="soft"
          label="Switch to KJV"
          onPress={() => setVersion("kjv")}
          style={{ marginTop: space.lg }}
        />
      </View>
    );
  } else if (!loader.ready) {
    body = (
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          padding: space.xxl,
          gap: space.md,
        }}
      >
        <BText variant="heading">Preparing {versionAbbr}</BText>
        <BText variant="caption" soft style={{ textAlign: "center" }}>
          Saving all 66 books to your phone so you can read offline. This only
          happens once per version.
        </BText>
        <ProgressBar value={loader.progress} style={{ width: 220 }} />
      </View>
    );
  } else if (data.loading) {
    body = (
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          padding: space.xl,
        }}
      >
        <BText variant="heading">Loading chapter</BText>
      </View>
    );
  } else if (data.error) {
    body = (
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          padding: space.xl,
        }}
      >
        <BText variant="heading">Could not load {versionAbbr}</BText>
        <BText
          variant="body"
          soft
          style={{ textAlign: "center", marginTop: space.sm }}
        >
          {String(data.error.message || data.error)}
        </BText>
        <Button
          variant="soft"
          label="Switch to KJV"
          onPress={() => setVersion("kjv")}
          style={{ marginTop: space.lg }}
        />
      </View>
    );
  } else {
    body = (
      <ChapterView
        book={book}
        chapter={chapter}
        versionAbbr={versionAbbr}
        copyright={data.attribution}
        verses={data.verses}
        highlights={data.highlights}
        bookmarks={data.bookmarks}
        memorizedVerses={data.memorizedVerses}
        noteVerses={data.noteVerses}
        fontScale={fontScale}
        lineSpacing={lineSpacing}
        scriptureFont={scriptureFont}
        paragraphMode={paragraphMode}
        readingTheme={readingTheme}
        currentIndex={narration.status === "idle" ? null : narration.index}
        focusVerse={focusVerse}
        onVersePress={onVersePress}
        onGoChapter={goChapter}
        onScroll={handleChapterScroll}
      />
    );
  }

  return (
    <Screen>
      {header}
      {body}
      <VerseActionSheet
        target={target}
        versionAbbr={versionAbbr}
        highlight={target ? data.highlights[target.verse] : null}
        bookmarked={target ? data.bookmarks.has(target.verse) : false}
        memorized={target ? data.memorizedVerses.has(target.verse) : false}
        crossReferences={crossReferences}
        crossReferencesError={crossReferencesError}
        onClose={() => setTarget(null)}
        onHighlight={async (color) => {
          await setHighlight(target.book, target.chapter, target.verse, color);
          data.refresh();
        }}
        onBookmark={async () => {
          await toggleBookmark(target.book, target.chapter, target.verse);
          data.refresh();
        }}
        onMemorize={async () => {
          try {
            await toggleMemorizedVerse(target.book, target.chapter, target.verse);
            data.refresh();
          } catch (error) {
            Alert.alert("Could not update memory verse", String(error.message || error));
          }
        }}
        onNote={() => {
          setNoteDraft({
            book: target.book,
            chapter: target.chapter,
            verse: target.verse,
          });
          setTarget(null);
        }}
        onListen={() => {
          const i = data.verses.findIndex((v) => v.verse === target.verse);
          narration.playFrom(i);
          setTarget(null);
        }}
        onCreateImage={() => {
          navigation.navigate("VerseCard", {
            book: target.book,
            chapter: target.chapter,
            verse: target.verse,
            text: target.text,
            versionAbbr,
            attribution: data.attribution,
          });
          setTarget(null);
        }}
        onProject={() => {
          navigation.navigate("Projector", {
            book: target.book,
            chapter: target.chapter,
            verse: target.verse,
            text: target.text,
            versionAbbr,
            version,
          });
          setTarget(null);
        }}
        onCompare={() => {
          navigation.navigate("Compare", {
            book: target.book,
            chapter: target.chapter,
            verse: target.verse,
            primaryVersion: version,
          });
          setTarget(null);
        }}
        onOpenCrossReference={(reference) => {
          setTarget(null);
          navigation.navigate("Tabs", {
            screen: "Bible",
            params: { book: reference.book, chapter: reference.chapter, verse: reference.verse },
          });
        }}
      />

      <SleepTimerSheet
        visible={timerVisible}
        onClose={() => setTimerVisible(false)}
        onSet={sleepTimer.setMinutes}
        onCancel={sleepTimer.cancel}
        remainingSeconds={sleepTimer.remainingSeconds}
      />
      <NoteEditorSheet
        visible={!!noteDraft}
        note={noteDraft}
        onClose={() => setNoteDraft(null)}
        onSaved={() => {
          setNoteDraft(null);
          data.refresh();
        }}
      />

      <MorphingModal
        view={versionSheet ? "versions" : null}
        onClose={() => setVersionSheet(false)}
        bottomInset={insets.bottom}
        accessibilityLabel="Bible version selector"
      >
        <View style={{ maxHeight: versionPickerMaxHeight }}>
          <MorphingModalHeader title="Bible version" />
          <ScrollView
            style={{
              flexShrink: 1,
              maxHeight: Math.max(120, versionPickerMaxHeight - 64),
            }}
            contentContainerStyle={{ paddingBottom: space.sm }}
            showsVerticalScrollIndicator
          >
            {versions.map((v) => (
              <Row
                key={v.id}
                title={`${v.abbr}  ${v.name}`}
                subtitle={
                  v.source === "youversion"
                    ? v.note
                    : v.loaded
                      ? v.note
                      : `${v.note}. Loads the first time you pick it.`
                }
                right={
                  v.id === version ? (
                    <Ionicons name="checkmark" size={20} color={t.accent} />
                  ) : null
                }
                onPress={() => {
                  setVersion(v.id);
                  setVersionSheet(false);
                }}
                style={{ paddingHorizontal: 0 }}
              />
            ))}
          </ScrollView>
        </View>
      </MorphingModal>

      <Sheet
        visible={sizeSheet}
        onClose={() => setSizeSheet(false)}
        title="Reader appearance"
      >
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: space.lg, paddingBottom: space.sm }}>
          <View style={{ gap: space.xs }}>
            <BText variant="label" soft>Text size</BText>
            <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
              <Button
                variant="soft"
                label="Smaller"
                onPress={() =>
                  setFontScale(
                    Math.max(0.8, Math.round((fontScale - 0.1) * 10) / 10),
                  )
                }
                style={{ flex: 1 }}
              />
              <BText variant="heading" style={{ minWidth: 56, textAlign: "center" }}>
                {Math.round(fontScale * 100)}%
              </BText>
              <Button
                variant="soft"
                label="Larger"
                onPress={() =>
                  setFontScale(
                    Math.min(1.8, Math.round((fontScale + 0.1) * 10) / 10),
                  )
                }
                style={{ flex: 1 }}
              />
            </View>
          </View>

          <View style={{ gap: space.xs }}>
            <BText variant="label" soft>Reading theme</BText>
            <Segmented
              value={readingTheme}
              onChange={setReadingTheme}
              options={[
                { value: "paper", label: "Paper" },
                { value: "sepia", label: "Sepia" },
                { value: "amoled", label: "AMOLED" },
              ]}
            />
          </View>

          <View style={{ gap: space.xs }}>
            <BText variant="label" soft>Typeface</BText>
            <Segmented
              value={scriptureFont}
              onChange={setScriptureFont}
              options={[
                { value: "literata", label: "Fraunces" },
                { value: "serif", label: "Serif" },
                { value: "sans", label: "Sans" },
              ]}
            />
          </View>

          <View style={{ gap: space.xs }}>
            <BText variant="label" soft>Line spacing</BText>
            <Segmented
              value={lineSpacing <= 1.45 ? "compact" : lineSpacing >= 1.78 ? "relaxed" : "normal"}
              onChange={(val) =>
                setLineSpacing(val === "compact" ? 1.4 : val === "relaxed" ? 1.85 : 1.62)
              }
              options={[
                { value: "compact", label: "Compact" },
                { value: "normal", label: "Normal" },
                { value: "relaxed", label: "Relaxed" },
              ]}
            />
          </View>

          <View style={{ gap: space.xs }}>
            <BText variant="label" soft>Layout</BText>
            <Segmented
              value={paragraphMode ? "paragraph" : "verses"}
              onChange={(val) => setParagraphMode(val === "paragraph")}
              options={[
                { value: "verses", label: "Verse by verse" },
                { value: "paragraph", label: "Paragraph" },
              ]}
            />
          </View>
        </ScrollView>
      </Sheet>
    </Screen>
  );
}

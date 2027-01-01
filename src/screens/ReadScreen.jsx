import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LayoutAnimation, Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "../beui/Icon";
import {
  BText,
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
import VersePopover from "../components/VersePopover";
import { VPill } from "../components/vui";
import { getBook, stepChapter } from "../data/books";
import { getVerseCrossReferences, setHighlight, toggleBookmark, toggleMemorizedVerse } from "../db/queries";
import { useChapter } from "../hooks/useChapter";
import { useNarration } from "../hooks/useNarration";
import { useSleepTimer } from "../hooks/useSleepTimer";
import { useVersionLoader } from "../hooks/useVersionLoader";
import { useVersions } from "../hooks/useVersions";
import {
  findDefaultYouVersionAudioBible,
  isYouVersionConfigured,
  listYouVersionAudioBibles,
} from "../services/youversion";
import { useSettings } from "../store/settings";
import { useMiniPlayer } from "../store/miniPlayer";
import { AppAlert as Alert } from "../services/appDialog";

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
  const narrationMode = useSettings((s) => s.narrationMode);
  const narrationSource = useSettings((s) => s.narrationSource);
  const audioBibleStableId = useSettings((s) => s.audioBibleStableId);
  const allowOnlineContent = useSettings((s) => s.allowOnlineContent);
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
  const refreshChapter = data.refresh;
  useEffect(() => navigation.addListener("focus", () => refreshChapter()), [navigation, refreshChapter]);

  const [focusVerse, setFocusVerse] = useState(null);
  const [target, setTarget] = useState(null);
  const [selectedRange, setSelectedRange] = useState(null);
  const [crossReferences, setCrossReferences] = useState([]);
  const [crossReferencesError, setCrossReferencesError] = useState(null);
  const [noteDraft, setNoteDraft] = useState(null);
  const [versionSheet, setVersionSheet] = useState(false);
  const [sizeSheet, setSizeSheet] = useState(false);
  const [headerCollapsed, setHeaderCollapsed] = useState(false);
  const [popover, setPopover] = useState(null);
  const [audioBibles, setAudioBibles] = useState([]);
  const preferredAudioBible = findDefaultYouVersionAudioBible(audioBibles);
  const autoPlayRef = useRef(false);
  const bookPlaylistRef = useRef(null);
  const versionPickerMaxHeight = Math.min(window.height * 0.72, 620);

  const versionInfo = versions.find((v) => v.id === version);
  const versionAbbr = versionInfo ? versionInfo.abbr : version.toUpperCase();
  const title = `${getBook(book).name}, chapter ${chapter}`;
  const selectedAudioBible =
    audioBibles.find((bible) => bible.stableId === audioBibleStableId) ||
    preferredAudioBible;
  const usesOnlineNarration =
    narrationMode !== "manual" || narrationSource === "youversion";
  const narrationAvailable =
    !usesOnlineNarration ||
    (allowOnlineContent && isYouVersionConfigured() && Boolean(selectedAudioBible?.stableId));

  useEffect(() => {
    let alive = true;
    if (!allowOnlineContent || !isYouVersionConfigured()) {
      setAudioBibles([]);
      return undefined;
    }
    listYouVersionAudioBibles()
      .then((bibles) => {
        if (alive) setAudioBibles(bibles);
      })
      .catch(() => {
        if (alive) setAudioBibles([]);
      });
    return () => {
      alive = false;
    };
  }, [allowOnlineContent]);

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
    voiceId:
      narrationMode === "manual" && narrationSource === "device"
        ? voiceId
        : null,
    voiceLanguage:
      narrationMode === "manual" && narrationSource === "device"
        ? voiceLanguage || versionInfo?.language
        : versionInfo?.language,
    audioBibleStableId:
      usesOnlineNarration ? selectedAudioBible?.stableId || null : null,
    book,
    chapter,
    onFinished: handleFinished,
    onError: (error) =>
      Alert.alert("Audio unavailable", String(error.message || error)),
  });
  const [timerVisible, setTimerVisible] = useState(false);
  const sleepTimer = useSleepTimer(narration.stop);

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
    narration.stop();
  }, [book, chapter, version, audioBibleStableId, narration.stop]);

  useEffect(() => {
    if (autoPlayRef.current && !data.loading && data.verses.length) {
      autoPlayRef.current = false;
      if (narrationAvailable) narration.play();
    }
  }, [data.loading, data.verses, narration.play, narrationAvailable]);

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

  // Tapping a verse opens the small toolbar next to it; "More" opens the full sheet.
  const onVersePress = useCallback(
    (item, pageY) => {
      setSelectedRange(null);
      setPopover({ book, chapter, verse: item.verse, text: item.text, y: pageY || 240 });
    },
    [book, chapter],
  );

  const onVerseRangeSelected = useCallback((firstVerse, lastVerse) => {
    const start = Math.min(firstVerse, lastVerse);
    const end = Math.max(firstVerse, lastVerse);
    const selectedVerses = data.verses.filter((verse) => verse.verse >= start && verse.verse <= end);
    if (!selectedVerses.length) return;
    setPopover(null);
    setSelectedRange({ start, end });
    setTarget({
      book,
      chapter,
      verse: start,
      endVerse: end,
      verses: selectedVerses,
      text: selectedVerses.length === 1
        ? selectedVerses[0].text
        : selectedVerses.map((verse) => `${verse.verse} ${verse.text}`).join("\n"),
    });
  }, [book, chapter, data.verses]);

  const closeVerseActions = useCallback(() => {
    setTarget(null);
    setSelectedRange(null);
  }, []);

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
    setPopover((current) => (current ? null : current));
    const collapsed = event.nativeEvent.contentOffset.y > 24;
    setHeaderCollapsed((previous) => {
      if (previous === collapsed) return previous;
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      return collapsed;
    });
  }, []);

  const header = (
    <View
      style={{
        minHeight: 56,
        flexDirection: "row",
        alignItems: "center",
        paddingLeft: space.lg,
        paddingRight: space.xs,
        gap: space.xs,
        backgroundColor: t.surface,
        borderBottomWidth: 1,
        borderBottomColor: t.line,
      }}
    >
      <Pressable
        onPress={() => navigation.navigate("BookPicker")}
        accessibilityRole="button"
        accessibilityLabel={`${getBook(book).name} ${chapter}. Choose book and chapter`}
        style={{ flexShrink: 1, minHeight: 44, flexDirection: "row", alignItems: "center", gap: 4 }}
      >
        <BText variant="title" numberOfLines={1} style={{ fontSize: 20, flexShrink: 1 }}>
          {getBook(book).name} {chapter}
        </BText>
        <Ionicons name="chevron-down" size={18} color={t.inkSoft} />
      </Pressable>
      <Chip label={versionAbbr} onPress={() => setVersionSheet(true)} />
      <View style={{ flex: 1 }} />
      <IconButton
        icon="headset-outline"
        label={narration.status === "idle" ? "Listen to this chapter" : "Listening"}
        active={narration.status !== "idle"}
        disabled={
          !data.verses.length ||
          (narration.status === "idle" && !narrationAvailable)
        }
        onPress={() => (narration.status === "idle" ? narration.play() : undefined)}
      />
      <IconButton icon="search-outline" label="Search Scripture" onPress={() => navigation.navigate("Search")} />
      <IconButton
        icon="git-compare-outline"
        label="Compare versions"
        onPress={() => navigation.navigate("Compare", { book, chapter, primaryVersion: version })}
      />
      <IconButton icon="text" label="Reader appearance" onPress={() => setSizeSheet(true)} />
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
        <VPill tone="soft" label="Switch to KJV"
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
        <VPill tone="soft" label="Switch to KJV"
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
        selectedVerse={popover ? popover.verse : null}
        selectedRange={selectedRange}
        onVersePress={onVersePress}
        onVerseRangeSelected={onVerseRangeSelected}
        onGoChapter={goChapter}
        onScroll={handleChapterScroll}
      />
    );
  }

  return (
    <Screen>
      {header}
      {body}
      <VersePopover
        popover={popover}
        versionAbbr={versionAbbr}
        highlight={popover ? data.highlights[popover.verse] : null}
        bookmarked={popover ? data.bookmarks.has(popover.verse) : false}
        onClose={() => setPopover(null)}
        onHighlight={async (color) => {
          await setHighlight(popover.book, popover.chapter, popover.verse, color);
          data.refresh();
          setPopover(null);
        }}
        onBookmark={async () => {
          await toggleBookmark(popover.book, popover.chapter, popover.verse);
          data.refresh();
          setPopover(null);
        }}
        onNote={() => {
          navigation.navigate("NoteEditor", { book: popover.book, chapter: popover.chapter, verse: popover.verse });
          setPopover(null);
        }}
        onMore={() => {
          setTarget({ book: popover.book, chapter: popover.chapter, verse: popover.verse, text: popover.text });
          setPopover(null);
        }}
      />

      <VerseActionSheet
        target={target}
        versionAbbr={versionAbbr}
        highlight={target ? data.highlights[target.verse] : null}
        bookmarked={target
          ? (target.verses || [{ verse: target.verse }]).every((verse) => data.bookmarks.has(verse.verse))
          : false}
        memorized={target
          ? (target.verses || [{ verse: target.verse }]).every((verse) => data.memorizedVerses.has(verse.verse))
          : false}
        crossReferences={crossReferences}
        crossReferencesError={crossReferencesError}
        onClose={closeVerseActions}
        onHighlight={async (color) => {
          const verseNumbers = target.verses
            ? target.verses.map((verse) => verse.verse)
            : [target.verse];
          for (const verseNumber of verseNumbers) {
            await setHighlight(target.book, target.chapter, verseNumber, color);
          }
          data.refresh();
        }}
        onBookmark={async () => {
          const verseNumbers = target.verses
            ? target.verses.map((verse) => verse.verse)
            : [target.verse];
          const removeAll = verseNumbers.every((verseNumber) => data.bookmarks.has(verseNumber));
          for (const verseNumber of verseNumbers) {
            if (data.bookmarks.has(verseNumber) === removeAll) {
              await toggleBookmark(target.book, target.chapter, verseNumber);
            }
          }
          data.refresh();
        }}
        onMemorize={async () => {
          try {
            const verseNumbers = target.verses
              ? target.verses.map((verse) => verse.verse)
              : [target.verse];
            const removeAll = verseNumbers.every((verseNumber) => data.memorizedVerses.has(verseNumber));
            for (const verseNumber of verseNumbers) {
              if (data.memorizedVerses.has(verseNumber) === removeAll) {
                await toggleMemorizedVerse(target.book, target.chapter, verseNumber);
              }
            }
            data.refresh();
          } catch (error) {
            Alert.alert("Could not update memory verse", String(error.message || error));
          }
        }}
        onNote={() => {
          navigation.navigate("NoteEditor", {
            book: target.book,
            chapter: target.chapter,
            verse: target.verse,
            endVerse: target.endVerse,
          });
          closeVerseActions();
        }}
        onListen={narrationAvailable ? () => {
          const i = data.verses.findIndex((v) => v.verse === target.verse);
          narration.playFrom(i);
          closeVerseActions();
        } : undefined}
        onCreateImage={() => {
          navigation.navigate("VerseCard", {
            book: target.book,
            chapter: target.chapter,
            verse: target.verse,
            text: target.text,
            versionAbbr,
            attribution: data.attribution,
          });
          closeVerseActions();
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
          closeVerseActions();
        }}
        onCompare={() => {
          navigation.navigate("Compare", {
            book: target.book,
            chapter: target.chapter,
            verse: target.verse,
            primaryVersion: version,
          });
          closeVerseActions();
        }}
        onOpenCrossReference={(reference) => {
          closeVerseActions();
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
                  v.source === "online"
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
              <VPill tone="soft" label="Smaller"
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
              <VPill tone="soft" label="Larger"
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
                { value: "literata", label: "Newsreader" },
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
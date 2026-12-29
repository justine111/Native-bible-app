import React, { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import {
  BText,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  IconButton,
  ProgressBar,
  Screen,
  fonts,
  space,
  useTheme,
} from '../beui';
import NarrationBar from '../components/NarrationBar';
import SleepTimerSheet from '../components/SleepTimerSheet';
import StoryRegionMap from '../components/StoryRegionMap';
import StoryVideo from '../components/StoryVideo';
import PhotoHero from '../components/PhotoHero';
import { formatRef } from '../data/books';
import { getStory, STORIES } from '../data/stories';
import { getStoryHeroImage } from '../data/heroImages';
import { getStoryMapInfo } from '../data/storyMap';
import { getChapterVerses, getTranslationAttribution } from '../db/queries';
import { useNarration } from '../hooks/useNarration';
import { useSleepTimer } from '../hooks/useSleepTimer';
import { useVersionLoader } from '../hooks/useVersionLoader';
import { useVersions } from '../hooks/useVersions';
import { getOnlineChapter, isOnlineVersion } from '../services/onlineBible';
import { useSettings } from '../store/settings';
import { useMiniPlayer } from '../store/miniPlayer';

export default function StoryScreen({ navigation, route }) {
  const t = useTheme();
  const story = getStory(route.params.id);
  const version = useSettings((s) => s.version);
  const fontScale = useSettings((s) => s.fontScale);
  const lineSpacing = useSettings((s) => s.lineSpacing);
  const scriptureFont = useSettings((s) => s.scriptureFont);
  const speechRate = useSettings((s) => s.speechRate);
  const voiceId = useSettings((s) => s.voiceId);
  const voiceLanguage = useSettings((s) => s.voiceLanguage);
  const setLastStoryId = useSettings((s) => s.setLastStoryId);
  const setMiniPlayer = useMiniPlayer((s) => s.setPlayer);
  const clearMiniPlayer = useMiniPlayer((s) => s.clearPlayer);
  const miniPlayerOwner = `story:${story ? story.id : route.params.id}`;
  const { versions } = useVersions();
  const versionLanguage = versions.find((item) => item.id === version)?.language;
  const loader = useVersionLoader(version);
  const [passage, setPassage] = useState([]);
  const [passageLoading, setPassageLoading] = useState(false);
  const [passageError, setPassageError] = useState(null);
  const [copyright, setCopyright] = useState(null);
  const [kidsMode, setKidsMode] = useState(false);
  const [quizResult, setQuizResult] = useState(null);
  const [timerVisible, setTimerVisible] = useState(false);

  useEffect(() => {
    if (story) setLastStoryId(story.id);
  }, [story, setLastStoryId]);

  useEffect(() => {
    if (!loader.ready || !story) return undefined;
    let alive = true;
    setPassageLoading(true);
    setPassageError(null);
    const loadPassage = isOnlineVersion(version)
      ? getOnlineChapter(version, story.book, story.chapter)
      : Promise.all([
        getChapterVerses(version, story.book, story.chapter),
        getTranslationAttribution(version),
      ]).then(([verses, attribution]) => ({ verses, attribution }));
    loadPassage
      .then(({ verses, attribution }) => {
        if (alive) {
          setPassage(verses.filter((r) => r.verse >= story.verseStart && r.verse <= story.verseEnd));
          setCopyright(attribution);
        }
      })
      .catch((error) => {
        if (alive) setPassageError(error);
      })
      .finally(() => {
        if (alive) setPassageLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [loader.ready, version, story]);

  const narration = useNarration({
    verses: passage,
    title: story ? story.title : '',
    rate: speechRate,
    voiceId,
    voiceLanguage: voiceLanguage || versionLanguage,
  });
  const sleepTimer = useSleepTimer(narration.stop);
  const {
    status: narrationStatus,
    index: narrationIndex,
    play: narrationPlay,
    pause: narrationPause,
    skip: narrationSkip,
    stop: narrationStop,
  } = narration;
  const { cancel: cancelSleepTimer } = sleepTimer;

  useEffect(() => {
    if (narrationStatus === 'idle') cancelSleepTimer();
  }, [narrationStatus, cancelSleepTimer]);

  useEffect(() => {
    if (narrationStatus === 'idle') {
      clearMiniPlayer(miniPlayerOwner);
      return;
    }
    setMiniPlayer({
      status: narrationStatus,
      index: narrationIndex,
      total: passage.length,
      title: story.title,
      remainingSeconds: sleepTimer.remainingSeconds,
      onSetTimer: () => setTimerVisible(true),
      onToggle: () => {
        if (narrationStatus === 'playing') narrationPause();
        else narrationPlay();
      },
      onPrev: () => narrationSkip(-1),
      onNext: () => narrationSkip(1),
      onStop: narrationStop,
    }, miniPlayerOwner);
  }, [narrationStatus, narrationIndex, narrationPlay, narrationPause, narrationSkip, narrationStop, passage.length, story, sleepTimer.remainingSeconds, setMiniPlayer, clearMiniPlayer, miniPlayerOwner]);

  useEffect(() => () => clearMiniPlayer(miniPlayerOwner), [clearMiniPlayer, miniPlayerOwner]);

  if (!story) return null;
  const ref = formatRef(story.book, story.chapter, story.verseStart, story.verseEnd);
  const size = 20 * fontScale;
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
  const mapInfo = getStoryMapInfo(story);
  const quizChoices = [story, ...STORIES.filter((item) => item.id !== story.id && (item.book !== story.book || item.chapter !== story.chapter)).slice(0, 3)]
    .map((item) => ({ id: item.id, reference: formatRef(item.book, item.chapter, item.verseStart, item.verseEnd) }))
    .sort((a, b) => a.reference.localeCompare(b.reference));

  const toggle = () => {
    if (narration.status === 'playing') narration.pause();
    else narration.play();
  };

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.sm }}>
        <IconButton icon="chevron-back" label="Back" onPress={() => navigation.goBack()} />
      </View>
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingTop: space.sm, gap: space.lg }}>
        <PhotoHero source={getStoryHeroImage(story.id)} style={{ height: 290 }}>
          <BText variant="caption" color="#F2C46D">{ref}</BText>
          <BText variant="display" color="#F4F1EA" style={{ fontSize: 34, lineHeight: 42 }}>
            {story.title}
          </BText>
        </PhotoHero>
        {!kidsMode ? <StoryVideo story={story} navigation={navigation} /> : null}

        <View style={{ gap: 4 }}>
          <BText variant="body" soft style={{ marginTop: 4, fontSize: kidsMode ? 22 : undefined, lineHeight: kidsMode ? 34 : undefined }}>
            {story.summary}
          </BText>
        </View>

        <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
          <Button
            icon={narration.status === 'playing' ? 'pause' : 'headset'}
            label={narration.status === 'playing' ? 'Pause' : narration.status === 'paused' ? 'Resume' : 'Listen'}
            onPress={toggle}
            disabled={!passage.length}
          />
          <Button
            variant="ghost"
            icon="happy-outline"
            label={kidsMode ? 'Kids mode on' : 'Kids mode'}
            onPress={() => {
              setKidsMode((value) => !value);
              setQuizResult(null);
            }}
          />
          <Button
            variant="ghost"
            icon="book-outline"
            label="Read the chapter"
            onPress={() =>
              navigation.navigate('Tabs', {
                screen: 'Bible',
                params: { book: story.book, chapter: story.chapter, verse: story.verseStart },
              })
            }
          />
          {mapInfo.label !== 'Place not specified' ? (
            <Button
              variant="ghost"
              icon="map-outline"
              label="Story map"
              onPress={() => navigation.navigate('StoryMap', { id: story.id })}
            />
          ) : null}
        </View>

        {kidsMode ? (
          <Card size="compact">
            <CardHeader><CardTitle>Story quiz</CardTitle></CardHeader>
            <CardContent style={{ gap: space.sm }}>
              <BText variant="body">Which Bible passage tells this story?</BText>
              {quizChoices.map((choice) => (
                <Button
                  key={choice.id}
                  variant="soft"
                  label={choice.reference}
                  onPress={() => setQuizResult(choice.id === story.id ? 'correct' : 'try-again')}
                />
              ))}
              {quizResult ? (
                <BText variant="label" color={quizResult === 'correct' ? t.accent : t.danger}>
                  {quizResult === 'correct' ? 'That’s right!' : 'Try again. Look at the story reference above.'}
                </BText>
              ) : null}
            </CardContent>
          </Card>
        ) : null}

        {mapInfo.label !== 'Place not specified' ? (
          <Card size="compact" variant="muted">
            <CardHeader><CardTitle>Story map</CardTitle></CardHeader>
            <CardContent style={{ gap: space.sm }}>
              <StoryRegionMap mapInfo={mapInfo} />
            </CardContent>
          </Card>
        ) : null}

        {!loader.ready ? (
          <View style={{ gap: space.sm }}>
            <BText variant="caption" soft>
              Preparing your Bible version
            </BText>
            <ProgressBar value={loader.progress} />
          </View>
        ) : passageLoading ? (
          <BText variant="caption" soft>
            Loading passage...
          </BText>
        ) : passageError ? (
          <BText variant="caption" soft>
            Could not load passage: {String(passageError.message || passageError)}
          </BText>
        ) : (
          <View style={{ gap: space.sm }}>
            {passage.map((v, i) => {
              const active = narration.status !== 'idle' && narration.index === i;
              return (
                <BText
                  key={v.verse}
                  style={{
                    fontFamily: scriptureFontFamily,
                    fontSize: size,
                    lineHeight: size * lineSpacing,
                    backgroundColor: active ? t.accentSoft : 'transparent',
                  }}
                >
                  <BText
                    style={{ fontFamily: scriptureFontBold, fontSize: size * 0.62, color: t.accent }}
                  >
                    {v.verse}
                    {'\u2002'}
                  </BText>
                  {v.text}
                </BText>
              );
            })}
            {copyright ? (
              <BText variant="caption" soft style={{ marginTop: space.md }}>
                {copyright}
              </BText>
            ) : null}
          </View>
        )}
      </ScrollView>

      {narration.status !== 'idle' ? (
        <NarrationBar
          status={narration.status}
          index={narration.index}
          total={passage.length}
          title={story.title}
          remainingSeconds={sleepTimer.remainingSeconds}
          onSetTimer={() => setTimerVisible(true)}
          onToggle={toggle}
          onPrev={() => narration.skip(-1)}
          onNext={() => narration.skip(1)}
          onStop={narration.stop}
        />
      ) : null}
      <SleepTimerSheet
        visible={timerVisible}
        onClose={() => setTimerVisible(false)}
        onSet={sleepTimer.setMinutes}
        onCancel={sleepTimer.cancel}
        remainingSeconds={sleepTimer.remainingSeconds}
      />
    </Screen>
  );
}

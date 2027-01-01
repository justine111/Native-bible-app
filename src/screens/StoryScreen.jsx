import React, { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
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
  radius,
  space,
  useTheme,
} from "../beui";
import NarrationBar from "../components/NarrationBar";
import SleepTimerSheet from "../components/SleepTimerSheet";
import StoryRegionMap from "../components/StoryRegionMap";
import StoryVideo from "../components/StoryVideo";
import PhotoHero from "../components/PhotoHero";
import { formatRef } from "../data/books";
import { getStory } from "../data/stories";
import { getStoryHeroImage } from "../data/heroImages";
import { getStoryMapInfo } from "../data/storyMap";
import { getChapterVerses, getTranslationAttribution } from "../db/queries";
import { useNarration } from "../hooks/useNarration";
import { useSleepTimer } from "../hooks/useSleepTimer";
import { useVersionLoader } from "../hooks/useVersionLoader";
import { useVersions } from "../hooks/useVersions";
import { getOnlineChapter, isOnlineVersion } from "../services/onlineBible";
import { useSettings } from "../store/settings";
import { useMiniPlayer } from "../store/miniPlayer";
import { buildStoryQuiz } from "../utils/storyQuiz";

export default function StoryScreen({ navigation, route }) {
  const t = useTheme();
  const story = getStory(route.params?.id);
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
  const miniPlayerOwner = `story:${story ? story.id : route.params?.id}`;

  const { versions } = useVersions();
  const versionLanguage = versions.find((v) => v.id === version)?.language;
  const loader = useVersionLoader(version);

  const [passage, setPassage] = useState([]);
  const [passageLoading, setPassageLoading] = useState(false);
  const [passageError, setPassageError] = useState(null);
  const [copyright, setCopyright] = useState(null);
  const [showMap, setShowMap] = useState(false);

  const [quizMode, setQuizMode] = useState(false);
  const [quizIndex, setQuizIndex] = useState(0);
  const [quizScore, setQuizScore] = useState(0);
  const [quizChoice, setQuizChoice] = useState(null);
  const [quizComplete, setQuizComplete] = useState(false);
  const [timerVisible, setTimerVisible] = useState(false);

  useEffect(() => {
    if (story) setLastStoryId(story.id);
  }, [story, setLastStoryId]);

  useEffect(() => {
    if (!loader.ready || !story) return undefined;
    let alive = true;
    setPassageLoading(true);
    setPassageError(null);
    const load = isOnlineVersion(version)
      ? getOnlineChapter(version, story.book, story.chapter)
      : Promise.all([
          getChapterVerses(version, story.book, story.chapter),
          getTranslationAttribution(version),
        ]).then(([verses, attribution]) => ({ verses, attribution }));

    load
      .then(({ verses, attribution }) => {
        if (!alive) return;
        setPassage(verses.filter((r) => r.verse >= story.verseStart && r.verse <= story.verseEnd));
        setCopyright(attribution);
      })
      .catch((err) => alive && setPassageError(err))
      .finally(() => alive && setPassageLoading(false));
    return () => {
      alive = false;
    };
  }, [loader.ready, version, story]);

  const narration = useNarration({
    verses: passage,
    title: story ? story.title : "",
    rate: speechRate,
    voiceId,
    voiceLanguage: voiceLanguage || versionLanguage,
  });
  const sleepTimer = useSleepTimer(narration.stop);

  useEffect(() => {
    if (narration.status === "idle") {
      sleepTimer.cancel();
      clearMiniPlayer(miniPlayerOwner);
      return;
    }
    setMiniPlayer(
      {
        status: narration.status,
        index: narration.index,
        total: passage.length,
        title: story.title,
        remainingSeconds: sleepTimer.remainingSeconds,
        onSetTimer: () => setTimerVisible(true),
        onToggle: () => (narration.status === "playing" ? narration.pause() : narration.play()),
        onPrev: () => narration.skip(-1),
        onNext: () => narration.skip(1),
        onStop: narration.stop,
      },
      miniPlayerOwner
    );
  }, [
    narration.status,
    narration.index,
    narration.play,
    narration.pause,
    narration.skip,
    narration.stop,
    passage.length,
    story,
    sleepTimer.remainingSeconds,
    sleepTimer.cancel,
    setMiniPlayer,
    clearMiniPlayer,
    miniPlayerOwner,
  ]);

  useEffect(() => () => clearMiniPlayer(miniPlayerOwner), [clearMiniPlayer, miniPlayerOwner]);

  const quizQuestions = useMemo(() => buildStoryQuiz(story), [story]);
  if (!story) return null;

  const ref = formatRef(story.book, story.chapter, story.verseStart, story.verseEnd);
  const mapInfo = getStoryMapInfo(story);
  const size = 20 * fontScale;
  const scriptureFontFamily =
    scriptureFont === "serif" ? fonts.fallbackSerif : scriptureFont === "sans" ? fonts.ui : fonts.scripture;
  const scriptureFontBold =
    scriptureFont === "serif" ? "serif" : scriptureFont === "sans" ? fonts.uiSemibold : fonts.scriptureBold;

  const activeQuestion = quizQuestions[quizIndex];
  const toggleQuiz = () => {
    setQuizMode((v) => !v);
    setQuizIndex(0);
    setQuizScore(0);
    setQuizChoice(null);
    setQuizComplete(false);
  };
  const answerQuiz = (choiceId) => {
    if (quizChoice) return;
    setQuizChoice(choiceId);
    if (choiceId === story.id) setQuizScore((s) => s + 1);
  };
  const nextQuiz = () => {
    if (quizIndex === quizQuestions.length - 1) return setQuizComplete(true);
    setQuizIndex((i) => i + 1);
    setQuizChoice(null);
  };
  const toggleNarration = () => (narration.status === "playing" ? narration.pause() : narration.play());

  return (
    <Screen>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: space.sm }}>
        <IconButton icon="chevron-back" label="Back" onPress={() => navigation.goBack()} />
        <Button
          small
          variant="ghost"
          icon="book-outline"
          label="Chapter"
          onPress={() =>
            navigation.navigate("Tabs", {
              screen: "Bible",
              params: { book: story.book, chapter: story.chapter, verse: story.verseStart },
            })
          }
        />
      </View>

      <ScrollView contentContainerStyle={{ padding: space.lg, paddingTop: space.xs, gap: space.lg, paddingBottom: space.xxl }}>
        <PhotoHero source={getStoryHeroImage(story.id)} style={{ height: 240 }}>
          <BText variant="caption" color="#E5B85C">
            {ref}
          </BText>
          <BText variant="display" color="#FFFFFF" style={{ fontSize: 28, lineHeight: 34 }}>
            {story.title}
          </BText>
        </PhotoHero>

        <BText variant="body" soft style={{ lineHeight: 25 }}>
          {story.summary}
        </BText>

        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
          <Button
            icon={narration.status === "playing" ? "pause" : "headset"}
            label={narration.status === "playing" ? "Pause" : narration.status === "paused" ? "Resume" : "Listen"}
            onPress={toggleNarration}
            disabled={!passage.length}
          />
          <Button variant="soft" icon="school-outline" label={quizMode ? "Exit quiz" : "Quiz"} onPress={toggleQuiz} />
          {mapInfo.label !== "Place not specified" ? (
            <Button
              variant="ghost"
              icon="map-outline"
              label={showMap ? "Hide map" : "Map"}
              onPress={() => setShowMap((v) => !v)}
            />
          ) : null}
        </View>

        {!quizMode ? <StoryVideo story={story} navigation={navigation} /> : null}

        {showMap && mapInfo.label !== "Place not specified" ? (
          <View style={{ gap: space.xs }}>
            <StoryRegionMap mapInfo={mapInfo} />
            <Button
              small
              variant="ghost"
              label="Open full map"
              onPress={() => navigation.navigate("StoryMap", { id: story.id })}
            />
          </View>
        ) : null}

        {quizMode ? (
          <Card size="compact">
            <CardHeader>
              <CardTitle>{quizComplete ? "Quiz complete" : `Question ${quizIndex + 1} of ${quizQuestions.length}`}</CardTitle>
            </CardHeader>
            <CardContent style={{ gap: space.md }}>
              {quizComplete ? (
                <>
                  <BText variant="heading">
                    Score: {quizScore} / {quizQuestions.length}
                  </BText>
                  <Button variant="soft" label="Try again" onPress={toggleQuiz} />
                </>
              ) : activeQuestion ? (
                <>
                  <ProgressBar value={(quizIndex + (quizChoice ? 1 : 0)) / quizQuestions.length} />
                  <BText variant="body">{activeQuestion.prompt}</BText>
                  <View style={{ gap: space.sm }}>
                    {activeQuestion.choices.map((choice) => {
                      const chosen = quizChoice === choice.id;
                      const correct = choice.id === story.id;
                      return (
                        <Pressable
                          key={choice.id}
                          onPress={() => answerQuiz(choice.id)}
                          disabled={!!quizChoice}
                          style={{
                            minHeight: 46,
                            justifyContent: "center",
                            paddingHorizontal: space.md,
                            borderRadius: radius.md,
                            borderWidth: 1,
                            borderColor: quizChoice && correct ? t.accent : chosen ? t.danger : t.line,
                            backgroundColor: (quizChoice && correct) || chosen ? t.accentSoft : t.surface,
                          }}
                        >
                          <BText variant="caption" color={quizChoice && correct ? t.accent : t.ink}>
                            {choice.label}
                          </BText>
                        </Pressable>
                      );
                    })}
                  </View>
                  <Button
                    label={quizIndex === quizQuestions.length - 1 ? "Finish quiz" : "Next"}
                    disabled={!quizChoice}
                    onPress={nextQuiz}
                  />
                </>
              ) : null}
            </CardContent>
          </Card>
        ) : null}

        <View style={{ gap: space.sm }}>
          <BText variant="label" accent>
            PASSAGE · {ref}
          </BText>
          {!loader.ready ? (
            <ProgressBar value={loader.progress} />
          ) : passageLoading ? (
            <BText variant="caption" soft>
              Loading passage…
            </BText>
          ) : passageError ? (
            <BText variant="caption" soft>
              Could not load passage: {String(passageError.message || passageError)}
            </BText>
          ) : (
            passage.map((v, i) => {
              const active = narration.status !== "idle" && narration.index === i;
              return (
                <BText
                  key={v.verse}
                  style={{
                    fontFamily: scriptureFontFamily,
                    fontSize: size,
                    lineHeight: size * lineSpacing,
                    backgroundColor: active ? t.accentSoft : "transparent",
                  }}
                >
                  <BText style={{ fontFamily: scriptureFontBold, fontSize: size * 0.62, color: t.accent }}>
                    {v.verse}
                    {"\u2002"}
                  </BText>
                  {v.text}
                </BText>
              );
            })
          )}
          {copyright ? (
            <BText variant="caption" soft style={{ marginTop: space.sm }}>
              {copyright}
            </BText>
          ) : null}
        </View>
      </ScrollView>

      {narration.status !== "idle" ? (
        <NarrationBar
          status={narration.status}
          index={narration.index}
          total={passage.length}
          title={story.title}
          remainingSeconds={sleepTimer.remainingSeconds}
          onSetTimer={() => setTimerVisible(true)}
          onToggle={toggleNarration}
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
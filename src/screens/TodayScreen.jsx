import React, { useCallback, useState } from "react";
import { ScrollView, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import {
  BText,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Screen,
  fonts,
  space,
  useTheme,
} from "../beui";
import PhotoHero from "../components/PhotoHero";
import { formatRef, getBook } from "../data/books";
import { getStory, STORIES } from "../data/stories";
import { getStoryHeroImage } from "../data/heroImages";
import { getVerseText } from "../db/queries";
import { useVersionLoader } from "../hooks/useVersionLoader";
import { getCatchUpReading } from "../services/readingPlan";
import { useSettings } from "../store/settings";

const DAILY_VERSES = [
  { book: 19, chapter: 23, verse: 1 },
  { book: 20, chapter: 3, verse: 5 },
  { book: 40, chapter: 5, verse: 9 },
  { book: 43, chapter: 14, verse: 27 },
  { book: 45, chapter: 8, verse: 28 },
  { book: 50, chapter: 4, verse: 6 },
  { book: 46, chapter: 13, verse: 13 },
];

export default function TodayScreen({ navigation }) {
  const t = useTheme();
  const position = useSettings((state) => state.position);
  const version = useSettings((state) => state.version);
  const lastStoryId = useSettings((state) => state.lastStoryId);
  const story = getStory(lastStoryId) || STORIES[0];
  const dayIndex = Math.floor(Date.now() / 86400000) % DAILY_VERSES.length;
  const verseRef = DAILY_VERSES[dayIndex];
  const [verseText, setVerseText] = useState("");
  const [plan, setPlan] = useState(null);
  const [verseError, setVerseError] = useState(null);
  const [planError, setPlanError] = useState(null);
  const [verseLoading, setVerseLoading] = useState(true);
  const [planLoading, setPlanLoading] = useState(true);
  const verseVersion = version.startsWith("yv:") ? "kjv" : version;
  const verseLoader = useVersionLoader(verseVersion);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      setPlanLoading(true);
      setPlanError(null);
      getCatchUpReading()
        .then((readingPlan) => {
          if (!active) return;
          setPlan(readingPlan);
          setPlanError(null);
          setPlanLoading(false);
        })
        .catch((error) => {
          if (active) {
            setPlanError(error);
            setPlanLoading(false);
          }
        });

      if (verseLoader.error) {
        setVerseError(verseLoader.error);
        setVerseLoading(false);
      } else if (verseLoader.ready) {
        setVerseLoading(true);
        setVerseError(null);
        getVerseText(verseVersion, verseRef.book, verseRef.chapter, verseRef.verse)
          .then((text) => {
            if (active) {
              setVerseText(text);
              setVerseLoading(false);
            }
          })
          .catch((error) => {
            if (active) {
              setVerseError(error);
              setVerseLoading(false);
            }
          });
      } else {
        setVerseLoading(true);
      }

      return () => {
        active = false;
      };
    }, [verseVersion, verseRef.book, verseRef.chapter, verseRef.verse, verseLoader.ready, verseLoader.error]),
  );

  const openReading = (book, chapter, verse) =>
    navigation.navigate("Tabs", {
      screen: "Bible",
      params: { book, chapter, verse },
    });

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: space.xxl, gap: space.md }}>
        <View style={{ gap: space.xs }}>
          <BText variant="display">Today</BText>
          <BText variant="caption" soft>
            {new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}
          </BText>
        </View>

        <PhotoHero source={getStoryHeroImage(story.id)} style={{ height: 330 }}>
          <BText variant="caption" color="#F2C46D" style={{ letterSpacing: 1.2, textTransform: "uppercase" }}>
            Continue story
          </BText>
          <BText variant="display" color="#F4F1EA" style={{ fontSize: 36, lineHeight: 44 }}>
            {story.title}
          </BText>
          <BText variant="caption" color="#D8D8E0">
            {formatRef(story.book, story.chapter, story.verseStart, story.verseEnd)}
          </BText>
          <CardDescription style={{ color: "#E2E0DA" }}>{story.summary}</CardDescription>
          <Button
            label="Continue story"
            icon="arrow-forward"
            onPress={() => navigation.navigate("Story", { id: story.id })}
            style={{ alignSelf: "flex-start", marginTop: space.xs }}
          />
        </PhotoHero>

        <Card size="compact" variant="muted">
          <CardHeader><CardTitle>Verse for today</CardTitle></CardHeader>
          <CardContent style={{ gap: space.sm }}>
            <BText variant="caption" color={t.accent}>
              {formatRef(verseRef.book, verseRef.chapter, verseRef.verse)}
            </BText>
            {version.startsWith("yv:") ? (
              <BText variant="caption" soft>Showing the offline KJV text for this verse.</BText>
            ) : null}
            <BText variant="body" style={{ fontFamily: fonts.scriptureItalic, fontSize: 20, lineHeight: 31 }}>
              {verseLoading
                ? "Preparing today’s verse…"
                : verseError
                  ? `Could not load today’s verse: ${String(verseError.message || verseError)}`
                  : verseText || "This verse is not available in the selected offline version."}
            </BText>
            <Button
              small
              variant="ghost"
              label={`Read ${formatRef(verseRef.book, verseRef.chapter, verseRef.verse)}`}
              onPress={() => openReading(verseRef.book, verseRef.chapter, verseRef.verse)}
              style={{ alignSelf: "flex-start", paddingHorizontal: 0 }}
            />
          </CardContent>
        </Card>

        <Card size="compact">
          <CardHeader>
            <CardTitle>Continue reading</CardTitle>
          </CardHeader>
          <CardContent style={{ gap: space.sm }}>
            <CardDescription>
              Pick up at {getBook(position.book).name} {position.chapter}.
            </CardDescription>
            <Button
              variant="soft"
              icon="book-outline"
              label="Open Bible"
              onPress={() => openReading(position.book, position.chapter)}
            />
          </CardContent>
        </Card>

        <Card size="compact" variant="muted">
          <CardHeader>
            <CardTitle>{plan ? "Today’s reading plan" : "Build a reading habit"}</CardTitle>
          </CardHeader>
          <CardContent style={{ gap: space.sm }}>
            <CardDescription>
              {planLoading
                ? "Checking your reading plan…"
                : planError
                  ? `Could not load your plan: ${String(planError.message || planError)}`
                  : plan
                    ? `${plan.readings.length} chapters ready · ${plan.completedCount} of ${plan.totalCount} completed`
                    : "Choose a pace and follow a plan through the whole Bible."}
            </CardDescription>
            <Button
              variant="ghost"
              label={plan ? "Open today’s chapters" : "Explore reading plans"}
              icon="arrow-forward"
              onPress={() => navigation.navigate("Tabs", { screen: "Study", params: { tab: "plan" } })}
              style={{ alignSelf: "flex-start", paddingHorizontal: 0 }}
            />
          </CardContent>
        </Card>
      </ScrollView>
    </Screen>
  );
}

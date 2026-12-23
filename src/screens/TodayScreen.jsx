import React, { useCallback, useState } from "react";
import { ScrollView, Share, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import Animated, { FadeInDown } from "react-native-reanimated";
import {
  BText,
  Button,
  Card,
  CardContent,
  CardDescription,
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
import PhotoHero from "../components/PhotoHero";
import { formatRef, getBook } from "../data/books";
import { getStory, STORIES } from "../data/stories";
import { getStoryHeroImage } from "../data/heroImages";
import { getVerseText } from "../db/queries";
import { useReducedMotionPreference } from "../hooks/use-reduced-motion";
import { useVersionLoader } from "../hooks/useVersionLoader";
import { getCatchUpReading } from "../services/readingPlan";
import { useSettings } from "../store/settings";
import { useVigilStore } from "../store/vigil";

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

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
  const reducedMotion = useReducedMotionPreference();
  const position = useSettings((state) => state.position);
  const version = useSettings((state) => state.version);
  const lastStoryId = useSettings((state) => state.lastStoryId);
  const streakDays = useVigilStore((state) => state.streakDays);
  const prayers = useVigilStore((state) => state.prayers);
  const recordDailyCheckIn = useVigilStore((state) => state.recordDailyCheckIn);
  const story = getStory(lastStoryId) || STORIES[0];
  const dayIndex = Math.floor(Date.now() / 86400000) % DAILY_VERSES.length;
  const verseRef = DAILY_VERSES[dayIndex];
  const [verseText, setVerseText] = useState("");
  const [copiedVerse, setCopiedVerse] = useState(false);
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
      recordDailyCheckIn();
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
    }, [verseVersion, verseRef.book, verseRef.chapter, verseRef.verse, verseLoader.ready, verseLoader.error, recordDailyCheckIn]),
  );

  const openReading = (book, chapter, verse) =>
    navigation.navigate("Tabs", {
      screen: "Bible",
      params: { book, chapter, verse },
    });

  const verseReference = formatRef(verseRef.book, verseRef.chapter, verseRef.verse);
  const verseAbbr = verseVersion.toUpperCase();
  const enter = (delay) =>
    reducedMotion ? undefined : FadeInDown.duration(320).delay(delay);

  const copyDailyVerse = async () => {
    if (!verseText) return;
    await Clipboard.setStringAsync(`\u201C${verseText}\u201D\n${verseReference} (${verseAbbr})`);
    setCopiedVerse(true);
    setTimeout(() => setCopiedVerse(false), 2000);
  };

  const shareDailyVerse = () => {
    if (!verseText) return;
    Share.share({
      message: `\u201C${verseText}\u201D\n${verseReference} (${verseAbbr})`,
    });
  };

  return (
    <Screen>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: space.lg, paddingBottom: space.xxl, gap: space.md }}
      >
        <Animated.View
          entering={enter(0)}
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: space.md,
          }}
        >
          <View style={{ gap: 2, flex: 1 }}>
            <BText variant="caption" color={t.accent} style={{ letterSpacing: 0.8, textTransform: "uppercase" }}>
              {getGreeting()}
            </BText>
            <BText variant="display">Today</BText>
            <BText variant="caption" soft>
              Pray, read and rest · {new Date().toLocaleDateString(undefined, { month: "short", day: "numeric" })}
            </BText>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.xs }}>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 5,
                paddingHorizontal: 11,
                height: 36,
                borderRadius: radius.pill,
                backgroundColor: t.accentSoft,
                borderWidth: 1,
                borderColor: t.line,
              }}
            >
              <Ionicons name="flame" size={15} color={t.accent} />
              <BText variant="label" color={t.accent} style={{ fontSize: 13 }}>
                {streakDays}d
              </BText>
            </View>
            <IconButton
              icon="search"
              label="Search Scripture"
              onPress={() => navigation.navigate("Search")}
              style={{
                width: 40,
                height: 40,
                backgroundColor: t.surface,
                borderWidth: 1,
                borderColor: t.line,
              }}
            />
          </View>
        </Animated.View>

        <Animated.View entering={enter(60)}>
          <PhotoHero source={getStoryHeroImage(story.id)} style={{ height: 320 }}>
            <BText variant="caption" color="#F2C46D" style={{ letterSpacing: 1.2, textTransform: "uppercase" }}>
              Continue story
            </BText>
            <BText variant="display" color="#F4F1EA" style={{ fontSize: 34, lineHeight: 42 }}>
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
        </Animated.View>

        <Animated.View entering={enter(95)} style={{ flexDirection: "row", gap: space.md }}>
          <Card
            size="compact"
            variant="muted"
            accessibilityRole="button"
            onPress={() => navigation.navigate("Tabs", { screen: "Saved", params: { tab: "prayers" } })}
            style={{ flex: 1 }}
          >
            <CardHeader>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Ionicons name="heart-outline" size={16} color={t.secondary} />
                <CardTitle style={{ fontSize: 15 }}>Prayer journal</CardTitle>
              </View>
            </CardHeader>
            <CardContent>
              <CardDescription>
                {prayers.filter((p) => !p.answered).length} active ·{" "}
                <BText variant="caption" color={t.secondary}>
                  {prayers.filter((p) => p.answered).length} answered
                </BText>
              </CardDescription>
            </CardContent>
          </Card>

          <Card
            size="compact"
            variant="muted"
            accessibilityRole="button"
            onPress={() => navigation.navigate("Tabs", { screen: "Stories" })}
            style={{ flex: 1 }}
          >
            <CardHeader>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Ionicons name="moon-outline" size={16} color={t.accent} />
                <CardTitle style={{ fontSize: 15 }}>Sleep & stories</CardTitle>
              </View>
            </CardHeader>
            <CardContent>
              <CardDescription>Rest in guided Scripture</CardDescription>
            </CardContent>
          </Card>
        </Animated.View>

        <Animated.View entering={enter(130)}>
          <Card size="compact">
            <CardHeader>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", flex: 1 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: space.xs }}>
                  <Ionicons name="sparkles-outline" size={16} color={t.accent} />
                  <CardTitle>Verse for today</CardTitle>
                </View>
                <View
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 3,
                    borderRadius: radius.pill,
                    backgroundColor: t.accentSoft,
                  }}
                >
                  <BText variant="caption" color={t.accent} style={{ fontFamily: fonts.uiSemibold }}>
                    {verseReference}
                  </BText>
                </View>
              </View>
            </CardHeader>
            <CardContent style={{ gap: space.md }}>
              {version.startsWith("yv:") ? (
                <BText variant="caption" soft>Showing the offline KJV text for this verse.</BText>
              ) : null}
              <View
                style={{
                  borderLeftWidth: 3,
                  borderLeftColor: t.accent,
                  paddingLeft: space.md,
                }}
              >
                <BText variant="body" style={{ fontFamily: fonts.scriptureItalic, fontSize: 20, lineHeight: 31 }}>
                  {verseLoading
                    ? "Preparing today’s verse…"
                    : verseError
                      ? `Could not load today’s verse: ${String(verseError.message || verseError)}`
                      : verseText || "This verse is not available in the selected offline version."}
                </BText>
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.xs }}>
                <Button
                  small
                  variant="soft"
                  icon="book-outline"
                  label="Read chapter"
                  onPress={() => openReading(verseRef.book, verseRef.chapter, verseRef.verse)}
                />
                <View style={{ flexDirection: "row", alignItems: "center", gap: 2 }}>
                  <IconButton
                    icon={copiedVerse ? "checkmark" : "copy-outline"}
                    label="Copy verse"
                    onPress={copyDailyVerse}
                    disabled={!verseText}
                    size={19}
                    active={copiedVerse}
                  />
                  <IconButton
                    icon="image-outline"
                    label="Create verse image"
                    onPress={() =>
                      navigation.navigate("VerseCard", {
                        book: verseRef.book,
                        chapter: verseRef.chapter,
                        verse: verseRef.verse,
                        text: verseText,
                        versionAbbr: verseAbbr,
                      })
                    }
                    disabled={!verseText}
                    size={19}
                  />
                  <IconButton
                    icon="share-outline"
                    label="Share verse"
                    onPress={shareDailyVerse}
                    disabled={!verseText}
                    size={19}
                  />
                </View>
              </View>
            </CardContent>
          </Card>
        </Animated.View>

        <Animated.View entering={enter(180)}>
          <Card size="compact" variant="muted">
            <CardHeader>
              <CardTitle>Continue reading</CardTitle>
            </CardHeader>
            <CardContent style={{ gap: space.sm }}>
              <CardDescription>
                Pick up at {getBook(position.book).name} {position.chapter}.
              </CardDescription>
              <View style={{ flexDirection: "row", gap: space.sm }}>
                <Button
                  variant="solid"
                  icon="book-outline"
                  label={`Open ${getBook(position.book).abbr} ${position.chapter}`}
                  onPress={() => openReading(position.book, position.chapter)}
                  style={{ flex: 1 }}
                />
                <Button
                  variant="soft"
                  icon="headset-outline"
                  label="Listen"
                  onPress={() =>
                    navigation.navigate("Tabs", {
                      screen: "Bible",
                      params: { book: position.book, chapter: position.chapter, autoplay: true },
                    })
                  }
                />
              </View>
            </CardContent>
          </Card>
        </Animated.View>

        <Animated.View entering={enter(240)}>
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
              {plan && plan.totalCount > 0 ? (
                <ProgressBar value={plan.completedCount / plan.totalCount} />
              ) : null}
              <Button
                variant="ghost"
                label={plan ? "Open today’s chapters" : "Explore reading plans"}
                icon="arrow-forward"
                onPress={() => navigation.navigate("Tabs", { screen: "Study", params: { tab: "plan" } })}
                style={{ alignSelf: "flex-start", paddingHorizontal: 0 }}
              />
            </CardContent>
          </Card>
        </Animated.View>
      </ScrollView>
    </Screen>
  );
}

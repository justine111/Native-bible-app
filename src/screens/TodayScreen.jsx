import React, { useCallback, useState } from "react";
import { Image, Linking, Pressable, ScrollView, Share, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import {
  BText,
  ProgressBar,
  Screen,
  fonts,
  radius,
  space,
  useTheme,
} from "../beui";
import { Button, IconButton } from "../components/vui";
import PhotoHero from "../components/PhotoHero";
import { formatRef, getBook } from "../data/books";
import { getDailyBackground, getLocalDayNumber } from "../data/dailyBackgrounds";
import { getVerseText } from "../db/queries";
import { useDailyPhoto } from "../hooks/useDailyPhoto";
import { useVersionLoader } from "../hooks/useVersionLoader";
import { getCatchUpReading } from "../services/readingPlan";
import { useSettings } from "../store/settings";
import { useVigilStore } from "../store/vigil";

const DAILY_VERSES = [
  { book: 19, chapter: 23, verse: 1 },
  { book: 20, chapter: 3, verse: 5 },
  { book: 40, chapter: 5, verse: 9 },
  { book: 43, chapter: 14, verse: 27 },
  { book: 45, chapter: 8, verse: 28 },
  { book: 50, chapter: 4, verse: 6 },
  { book: 46, chapter: 13, verse: 13 },
];

const STORY_TILES = [
  { id: "goliath", title: "David and\nGoliath", color: "#34766B" },
  { id: "jonah", title: "Jonah and\nthe great fish", color: "#60458C" },
  { id: "prodigal", title: "The prodigal\nson", color: "#A13C5A" },
];

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function QuickAction({ icon, label, onPress, disabled }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => ({
        flex: 1,
        minHeight: 84,
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: t.line,
        backgroundColor: pressed ? t.surfaceAlt : t.surface,
        opacity: disabled ? 0.45 : 1,
      })}
    >
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: 20,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: t.accentSoft,
        }}
      >
        <Ionicons name={icon} size={20} color={t.accent} />
      </View>
      <BText variant="caption" style={{ fontWeight: "700" }}>
        {label}
      </BText>
    </Pressable>
  );
}

export default function TodayScreen({ navigation }) {
  const t = useTheme();
  const position = useSettings((state) => state.position);
  const version = useSettings((state) => state.version);
  const streakDays = useVigilStore((state) => state.streakDays);
  const recordDailyCheckIn = useVigilStore((state) => state.recordDailyCheckIn);
  // Local day number: the verse and the photo both change at local midnight.
  const dayIndex = getLocalDayNumber() % DAILY_VERSES.length;
  const verseRef = DAILY_VERSES[dayIndex];
  const verseVersion = version.startsWith("yv:") ? "kjv" : version;
  const dailyPhoto = useDailyPhoto();
  const verseLoader = useVersionLoader(verseVersion);
  const [verseText, setVerseText] = useState("");
  const [copiedVerse, setCopiedVerse] = useState(false);
  const [plan, setPlan] = useState(null);
  const [verseError, setVerseError] = useState(null);
  const [planError, setPlanError] = useState(null);
  const [verseLoading, setVerseLoading] = useState(true);
  const [planLoading, setPlanLoading] = useState(true);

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
          setPlanLoading(false);
        })
        .catch((error) => {
          if (!active) return;
          setPlanError(error);
          setPlanLoading(false);
        });

      if (verseLoader.error) {
        setVerseError(verseLoader.error);
        setVerseLoading(false);
      } else if (verseLoader.ready) {
        setVerseLoading(true);
        setVerseError(null);
        getVerseText(verseVersion, verseRef.book, verseRef.chapter, verseRef.verse)
          .then((text) => {
            if (!active) return;
            setVerseText(text);
            setVerseLoading(false);
          })
          .catch((error) => {
            if (!active) return;
            setVerseError(error);
            setVerseLoading(false);
          });
      } else {
        setVerseLoading(true);
      }

      return () => {
        active = false;
      };
    }, [
      verseVersion,
      verseRef.book,
      verseRef.chapter,
      verseRef.verse,
      verseLoader.ready,
      verseLoader.error,
      recordDailyCheckIn,
    ]),
  );

  const openReading = (book, chapter, verse, autoplay = false) =>
    navigation.navigate("Tabs", {
      screen: "Bible",
      params: { book, chapter, verse, autoplay },
    });

  const verseReference = formatRef(verseRef.book, verseRef.chapter, verseRef.verse);
  const verseAbbr = verseVersion.toUpperCase();
  const shareDailyVerse = () => {
    if (!verseText) return;
    Share.share({
      message: `“${verseText}”\n${verseReference} (${verseAbbr})`,
    });
  };

  const copyDailyVerse = async () => {
    if (!verseText) return;
    await Clipboard.setStringAsync(`“${verseText}”\n${verseReference} (${verseAbbr})`);
    setCopiedVerse(true);
    setTimeout(() => setCopiedVerse(false), 2000);
  };

  const dayNumber = plan ? Math.min(plan.elapsedDays + 1, plan.durationDays) : 0;
  const planProgress = plan ? plan.completedCount / plan.totalCount : 0;

  return (
    <Screen>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: space.lg,
          paddingTop: space.md,
          paddingBottom: space.xxl,
          gap: space.md,
        }}
      >
        <View
          style={{
            minHeight: 52,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: space.sm,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.xs }}>
            <Image
              source={require("../../assets/img/versea.jpg")}
              resizeMode="contain"
              style={{ width: 29, height: 29, borderRadius: 14.5 }}
            />
            <BText variant="title" style={{ fontSize: 26, color: t.header }}>
              Versea
            </BText>
          </View>
          <View
            accessibilityLabel={`${streakDays} day reading streak`}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 7,
              height: 40,
              paddingHorizontal: 13,
              borderRadius: radius.pill,
              backgroundColor: t.surface,
              borderWidth: 1,
              borderColor: t.line,
            }}
          >
            <Ionicons name="ellipse" size={11} color={t.accentWarm} />
            <BText variant="label" style={{ fontSize: 13 }}>
              {streakDays} day streak
            </BText>
          </View>
        </View>

        <View>
          <PhotoHero
            source={dailyPhoto.source || getDailyBackground()}
            fallbackSource={getDailyBackground()}
            style={{ height: 340 }}
          >
            <BText
              variant="caption"
              color="#F2C46D"
              style={{ letterSpacing: 1.3, textTransform: "uppercase" }}
            >
              Verse of the day
            </BText>
            <BText
              variant="title"
              color="#FFFFFF"
              numberOfLines={7}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
              style={{ fontFamily: fonts.scriptureBold, fontSize: 25, lineHeight: 33 }}
            >
              {verseLoading
                ? "Preparing today\u2019s verse\u2026"
                : verseError
                  ? `Could not load today\u2019s verse: ${String(verseError.message || verseError)}`
                  : verseText || "This verse is not available in the selected offline version."}
            </BText>
            <BText variant="label" color="#E7ECF6">
              {verseReference} {"\u00B7"} {verseAbbr}
            </BText>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <BText variant="caption" color="#D6DCE8">
                {getGreeting()}
              </BText>
              <View style={{ flexDirection: "row", gap: space.xs }}>
                <IconButton
                  icon={copiedVerse ? "checkmark" : "copy-outline"}
                  label={copiedVerse ? "Verse copied" : "Copy verse"}
                  onPress={copyDailyVerse}
                  disabled={!verseText}
                  color="#FFFFFF"
                  style={{ backgroundColor: "rgba(255,255,255,0.18)" }}
                />
                <IconButton
                  icon="headset-outline"
                  label="Listen to verse"
                  onPress={() => openReading(verseRef.book, verseRef.chapter, verseRef.verse, true)}
                  color="#FFFFFF"
                  style={{ backgroundColor: "rgba(255,255,255,0.18)" }}
                />
                <IconButton
                  icon="share-outline"
                  label="Share verse"
                  onPress={shareDailyVerse}
                  disabled={!verseText}
                  color="#FFFFFF"
                  style={{ backgroundColor: "rgba(255,255,255,0.18)" }}
                />
              </View>
            </View>
          </PhotoHero>
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              top: space.md,
              left: space.md,
              height: 28,
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              paddingHorizontal: 12,
              borderRadius: radius.pill,
              backgroundColor: "rgba(13,21,48,0.5)",
            }}
          >
            <Ionicons name="image-outline" size={14} color="#FFFFFF" />
            <BText variant="caption" color="#FFFFFF">
              New photo daily
            </BText>
          </View>
          {dailyPhoto.credit ? (
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={`Photo by ${dailyPhoto.credit.author}, ${dailyPhoto.credit.license}, on Wikimedia Commons. Opens the photo page.`}
              onPress={() => Linking.openURL(dailyPhoto.credit.url)}
              style={{ minHeight: 32, justifyContent: "center", paddingTop: space.xs }}
            >
              <BText variant="caption" soft numberOfLines={1}>
                Photo: {dailyPhoto.credit.author} {"\u00B7"} {dailyPhoto.credit.license} {"\u00B7"} Wikimedia Commons
              </BText>
            </Pressable>
          ) : null}
        </View>

        <View style={{ flexDirection: "row", gap: space.sm }}>
          <QuickAction
            icon="create-outline"
            label="Note"
            onPress={() =>
              navigation.navigate("NoteEditor", {
                book: verseRef.book,
                chapter: verseRef.chapter,
                verse: verseRef.verse,
              })
            }
          />
          <QuickAction icon="heart-outline" label="Prayer" onPress={() => navigation.navigate("PrayerEditor")} />
          <QuickAction
            icon="school-outline"
            label="Memorize"
            onPress={() => navigation.navigate("Tabs", { screen: "Study", params: { tab: "memory" } })}
          />
          <QuickAction
            icon="image-outline"
            label="Verse image"
            disabled={!verseText}
            onPress={() =>
              navigation.navigate("VerseCard", {
                book: verseRef.book,
                chapter: verseRef.chapter,
                verse: verseRef.verse,
                text: verseText,
                versionAbbr: verseAbbr,
              })
            }
          />
        </View>

        <Pressable
          accessibilityRole="button"
          onPress={() => openReading(position.book, position.chapter)}
          style={({ pressed }) => ({
            minHeight: 104,
            flexDirection: "row",
            alignItems: "center",
            gap: space.md,
            padding: space.md,
            borderRadius: radius.md,
            backgroundColor: pressed ? t.surfaceAlt : t.surface,
            borderWidth: 1,
            borderColor: t.line,
          })}
        >
          <View
            style={{
              width: 68,
              height: 68,
              borderRadius: radius.md,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: t.accentSoft,
            }}
          >
            <BText variant="display" color={t.accent} style={{ fontSize: 36 }}>
              {position.chapter}
            </BText>
          </View>
          <View style={{ flex: 1, gap: 3 }}>
            <BText variant="caption" soft>
              Continue reading
            </BText>
            <BText variant="heading">
              {getBook(position.book).name} {position.chapter}
            </BText>
            <BText variant="caption" color={t.accent}>
              Open where you left off
            </BText>
          </View>
          <View
            style={{
              width: 48,
              height: 48,
              borderRadius: radius.pill,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: t.accent,
            }}
          >
            <Ionicons name="chevron-forward" size={24} color={t.onAccent} />
          </View>
        </Pressable>

        <View
          style={{
            padding: space.md,
            gap: space.sm,
            borderRadius: radius.md,
            backgroundColor: t.surface,
            borderWidth: 1,
            borderColor: t.line,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <BText variant="heading">Today’s plan</BText>
            <BText variant="caption" soft>
              {plan ? `Day ${dayNumber} of ${plan.durationDays}` : "Build a daily habit"}
            </BText>
          </View>
          {plan ? (
            <>
              <BText variant="caption" soft>
                Read through the Bible
              </BText>
              <ProgressBar value={planProgress} />
              <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: space.sm }}>
                {planLoading ? (
                  <BText variant="caption" soft>Loading today’s chapters…</BText>
                ) : planError ? (
                  <BText variant="caption" color={t.danger}>
                    Could not load your plan: {String(planError.message || planError)}
                  </BText>
                ) : plan.readings.length ? (
                  plan.readings.slice(0, 2).map((reading) => (
                    <Button
                      key={`${reading.book}:${reading.chapter}`}
                      small
                      variant="soft"
                      label={`${getBook(reading.book).abbr} ${reading.chapter}`}
                      onPress={() => openReading(reading.book, reading.chapter)}
                    />
                  ))
                ) : (
                  <BText variant="caption" color={t.secondary}>Your reading plan is complete.</BText>
                )}
                <Button
                  small
                  variant="ghost"
                  label="Open plan"
                  icon="arrow-forward"
                  onPress={() => navigation.navigate("Tabs", { screen: "Study", params: { tab: "plan" } })}
                  style={{ marginLeft: "auto" }}
                />
              </View>
            </>
          ) : (
            <>
              <BText variant="caption" soft>
                {planLoading
                  ? "Checking your reading plan…"
                  : planError
                    ? `Could not load your plan: ${String(planError.message || planError)}`
                    : "Choose a pace and follow a plan through the whole Bible."}
              </BText>
              <Button
                small
                variant="solid"
                label="Explore plans"
                icon="arrow-forward"
                onPress={() => navigation.navigate("Tabs", { screen: "Study", params: { tab: "plan" } })}
                style={{ alignSelf: "flex-start", marginTop: space.xs }}
              />
            </>
          )}
        </View>

        <View style={{ gap: space.sm }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <BText variant="heading">Stories</BText>
            <Pressable
              accessibilityRole="button"
              onPress={() => navigation.navigate("Tabs", { screen: "Stories" })}
              hitSlop={8}
            >
              <BText variant="label" color={t.accent}>See all</BText>
            </Pressable>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
            {STORY_TILES.map((story) => (
              <Pressable
                key={story.id}
                accessibilityRole="button"
                accessibilityLabel={`Play story: ${story.title.replace("\n", " ")}`}
                onPress={() => navigation.navigate("Story", { id: story.id })}
                style={({ pressed }) => ({
                  width: 164,
                  height: 184,
                  borderRadius: radius.md,
                  overflow: "hidden",
                  padding: space.md,
                  justifyContent: "space-between",
                  backgroundColor: story.color,
                  opacity: pressed ? 0.88 : 1,
                })}
              >
                <View
                  pointerEvents="none"
                  style={{
                    position: "absolute",
                    width: 115,
                    height: 115,
                    borderRadius: 58,
                    top: -35,
                    right: -15,
                    backgroundColor: "rgba(255,255,255,0.12)",
                  }}
                />
                <View
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: radius.pill,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: "rgba(255,255,255,0.2)",
                  }}
                >
                  <Ionicons name="play" size={18} color="#FFFFFF" />
                </View>
                <BText
                  variant="heading"
                  color="#FFFFFF"
                  style={{ fontFamily: fonts.scriptureBold, fontSize: 19, lineHeight: 24 }}
                >
                  {story.title}
                </BText>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      </ScrollView>
    </Screen>
  );
}

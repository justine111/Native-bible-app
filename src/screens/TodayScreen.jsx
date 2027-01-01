import React, { useCallback, useState } from "react";
import { Image, Pressable, ScrollView, Share, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import Animated, { FadeInDown } from "react-native-reanimated";
import Ionicons from "../beui/Icon";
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
import StoryCover from "../components/StoryCover";
import { formatRef, getBook } from "../data/books";
import { getCategory } from "../data/bookCategories";
import { getDailyBackground, getLocalDayNumber } from "../data/dailyBackgrounds";
import { getStory, getStoryVideoThumbnail } from "../data/stories";
import { getStoryHeroImage } from "../data/heroImages";
import { getVerseText } from "../db/queries";
import { useReducedMotionPreference } from "../hooks/use-reduced-motion";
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

const STORY_IDS = ["goliath", "jonah", "prodigal"];

// Story-style shortcuts built from today's verse. Each one opens a different way to spend a minute with it.
function StoryRing({ icon, label, onPress, disabled }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => ({
        width: "20%",
        flexShrink: 0,
        minWidth: 0,
        maxWidth: 76,
        alignItems: "center",
        gap: 6,
        opacity: disabled ? 0.5 : pressed ? 0.8 : 1,
      })}
    >
      <View
        style={{
          width: 64,
          height: 64,
          borderRadius: 32,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: t.storyRing,
        }}
      >
        <Ionicons name={icon} size={28} color={t.storyRingText} />
      </View>
      <BText variant="caption" style={{ fontFamily: fonts.uiSemibold, fontSize: 12 }}>
        {label}
      </BText>
    </Pressable>
  );
}

function Section({ index, reduced, children, style }) {
  return (
    <Animated.View
      entering={reduced ? undefined : FadeInDown.duration(300).delay(index * 50)}
      style={style}
    >
      {children}
    </Animated.View>
  );
}

function StoryTile({ story, onPress, allowOnline }) {
  const thumbnail = getStoryVideoThumbnail(story.id);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Play story: ${story.title}`}
      style={({ pressed }) => ({
        width: 148,
        borderRadius: radius.md,
        overflow: "hidden",
        opacity: pressed ? 0.88 : 1,
      })}
    >
      <StoryCover
        story={story}
        showTitle={false}
        aspectRatio={148 / 190}
        thumbnail={thumbnail}
        allowOnlineContent={allowOnline}
        fallbackSource={getStoryHeroImage(story.id)}
      />
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          padding: space.md,
          paddingTop: space.xl,
          backgroundColor: "rgba(10,16,32,0.55)",
        }}
      >
        <BText numberOfLines={2} style={{ color: "#FFFFFF", fontFamily: fonts.uiSemibold, fontSize: 14, lineHeight: 18 }}>
          {story.title}
        </BText>
      </View>
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          top: space.sm,
          left: space.sm,
          width: 28,
          height: 28,
          borderRadius: 14,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "rgba(10,16,32,0.5)",
        }}
      >
        <Ionicons name="play" size={13} color="#FFFFFF" />
      </View>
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
  const verseVersion = version;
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
  const reduced = useReducedMotionPreference();
  const allowOnline = useSettings((state) => state.allowOnlineContent);
  const firstReading = plan && plan.readings.length ? plan.readings[0] : null;
  const planCategory = getCategory(firstReading ? firstReading.book : 43, t.mode);
  const todayLabel = new Date().toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  }).toUpperCase();

  return (
    <Screen>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: space.lg,
          paddingTop: space.sm,
          paddingBottom: space.xxl,
          gap: space.lg,
        }}
      >
        <View
          style={{
            minHeight: 52,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
            <Image
              source={require("../../assets/img/versea.jpg")}
              resizeMode="contain"
              style={{ width: 28, height: 28, borderRadius: 10 }}
            />
            <BText variant="title" style={{ color: t.header }}>
              Versea
            </BText>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <View
              accessibilityLabel={`${streakDays} day reading streak`}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 5,
                height: 36,
                paddingHorizontal: 12,
                marginRight: space.xs,
                borderRadius: radius.pill,
                backgroundColor: t.surfaceAlt,
              }}
            >
              <Ionicons name="flame" size={16} color={t.accentWarm} />
              <BText variant="label">{streakDays}</BText>
            </View>
            <IconButton icon="search-outline" label="Search" onPress={() => navigation.navigate("Search")} />
            <IconButton icon="settings-outline" label="Settings" onPress={() => navigation.navigate("Settings")} />
          </View>
        </View>

        <View
          style={{
            flexDirection: "row",
            alignItems: "flex-end",
            justifyContent: "space-between",
          }}
        >
          <View>
            <BText
              variant="caption"
              soft
              style={{
                marginBottom: 2,
                fontFamily: fonts.uiSemibold,
                fontSize: 10,
                letterSpacing: 1.1,
                textTransform: "uppercase",
              }}
            >
              A quiet moment
            </BText>
            <BText variant="display" style={{ fontFamily: fonts.scriptureBold }}>
              Today
            </BText>
          </View>
          <BText
            variant="caption"
            soft
            style={{ paddingBottom: 5, fontFamily: fonts.uiSemibold, fontSize: 11 }}
          >
            {todayLabel}
          </BText>
        </View>

        <Section
          index={0}
          reduced={reduced}
          style={{
            width: "100%",
            flexDirection: "row",
            justifyContent: "space-between",
          }}
        >
          <StoryRing
            icon="book-outline"
            label="Verse"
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
          <StoryRing
            icon="prayer-outline"
            label="Prayer"
            onPress={() =>
              navigation.navigate("PrayerEditor", {
                book: verseRef.book,
                chapter: verseRef.chapter,
                verse: verseRef.verse,
                category: "thanks",
              })
            }
          />
          <StoryRing
            icon="heart-outline"
            label="Reflect"
            onPress={() =>
              navigation.navigate("NoteEditor", {
                book: verseRef.book,
                chapter: verseRef.chapter,
                verse: verseRef.verse,
                title: `Reflecting on ${verseReference}`,
              })
            }
          />
          <StoryRing
            icon="document-text-outline"
            label="Note"
            onPress={() =>
              navigation.navigate("NoteEditor", {
                book: verseRef.book,
                chapter: verseRef.chapter,
                verse: verseRef.verse,
                title: `Note on ${verseReference}`,
              })
            }
          />
          <StoryRing
            icon="headset-outline"
            label="Listen"
            onPress={() => openReading(verseRef.book, verseRef.chapter, verseRef.verse, true)}
          />
        </Section>

        <Section index={1} reduced={reduced}>
          <View
            style={{
              height: 300,
              width: "100%",
              borderRadius: radius.lg,
              overflow: "hidden",
              justifyContent: "flex-end",
              padding: space.lg,
              gap: space.md,
              backgroundColor: "#0A1020",
            }}
          >
            {/* 1. Blurred full-bleed backdrop */}
            <Image
              source={getDailyBackground()}
              resizeMode="cover"
              blurRadius={18}
              style={{
                position: "absolute",
                top: 0,
                right: 0,
                bottom: 0,
                left: 0,
                opacity: 0.45,
              }}
            />

            {/* 2. Uncropped foreground photo */}
            <Image
              source={getDailyBackground()}
              resizeMode="cover"
              style={{
                position: "absolute",
                top: 0,
                right: 0,
                bottom: 0,
                left: 0,
                width: "120%",
                height: "120%",
              }}
            />

            {/* 3. Dark scrim so white text & buttons stay readable */}
            <View
              pointerEvents="none"
              style={{
                position: "absolute",
                top: 0,
                right: 0,
                bottom: 0,
                left: 0,
                backgroundColor: "rgba(10, 16, 32, 0.35)",
              }}
            />

            {/* 4. Verse content */}
            <BText
              numberOfLines={7}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
              style={{
                color: "#FFFFFF",
                fontFamily: fonts.scriptureBold,
                fontSize: 26,
                lineHeight: 30,
                letterSpacing: -0.2,
              }}
            >
              {verseLoading
                ? "Preparing today\u2019s verse\u2026"
                : verseError
                  ? `Could not load today\u2019s verse: ${String(verseError.message || verseError)}`
                  : verseText || "This verse is not available in the selected offline version."}
            </BText>

            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <BText variant="label" color="#E7ECF6">
                {verseReference}
              </BText>
              <View style={{ flexDirection: "row", gap: space.xs }}>
                <IconButton
                  icon="headset-outline"
                  label="Listen to verse"
                  onPress={() => openReading(verseRef.book, verseRef.chapter, verseRef.verse, true)}
                  size={20}
                  color="#FFFFFF"
                  style={{ width: 40, height: 40, backgroundColor: "rgba(255,255,255,0.2)" }}
                />
                <IconButton
                  icon={copiedVerse ? "checkmark" : "copy-outline"}
                  label={copiedVerse ? "Verse copied" : "Copy verse"}
                  onPress={copyDailyVerse}
                  disabled={!verseText}
                  size={20}
                  color="#FFFFFF"
                  style={{ width: 40, height: 40, backgroundColor: "rgba(255,255,255,0.2)" }}
                />
                <IconButton
                  icon="share-outline"
                  label="Share verse"
                  onPress={shareDailyVerse}
                  disabled={!verseText}
                  size={20}
                  color="#FFFFFF"
                  style={{ width: 40, height: 40, backgroundColor: "rgba(255,255,255,0.2)" }}
                />
              </View>
            </View>

            {/* 5. Top-left badge */}
            <View
              pointerEvents="none"
              style={{
                position: "absolute",
                top: space.md,
                left: space.md,
                height: 26,
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
                paddingHorizontal: 10,
                borderRadius: radius.pill,
                backgroundColor: "rgba(10,16,32,0.45)",
              }}
            >
              <BText variant="caption" color="#FFFFFF" style={{ fontFamily: fonts.uiSemibold, fontSize: 12 }}>
                Verse of the day
              </BText>
            </View>
          </View>
        </Section>

        <Section index={2} reduced={reduced}>
          <Pressable
            accessibilityRole="button"
            onPress={() => openReading(position.book, position.chapter)}
            style={({ pressed }) => ({
              flexDirection: "row",
              alignItems: "center",
              gap: space.md,
              padding: space.lg,
              borderRadius: radius.md,
              backgroundColor: pressed ? t.surfaceAlt : t.surface,
              borderWidth: 1,
              borderColor: t.line,
            })}
          >
            <View style={{ flex: 1, gap: 2 }}>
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
            <Ionicons name="chevron-forward" size={22} color={t.inkSoft} />
          </Pressable>
        </Section>

        <Section index={3} reduced={reduced}>
          <View
            style={{
              padding: space.lg,
              gap: space.md,
              borderRadius: radius.md,
              backgroundColor: t.surface,
              borderWidth: 1,
              borderColor: t.line,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
              <View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 10,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: planCategory.bg,
                }}
              >
                <Ionicons name={planCategory.icon} size={20} color={planCategory.fg} />
              </View>
              <View style={{ flex: 1 }}>
                <BText variant="heading">Read through the Bible</BText>
                <BText variant="caption" soft>
                  {plan
                    ? `Day ${dayNumber} of ${plan.durationDays}${plan.readings.length ? ` \u00B7 ${plan.readings.length} ${plan.readings.length === 1 ? "chapter" : "chapters"} today` : ""}`
                    : planLoading
                      ? "Checking your reading plan\u2026"
                      : "Pick a pace and build a daily habit"}
                </BText>
              </View>
              {plan && firstReading ? (
                <Button
                  small
                  variant="soft"
                  label="Read"
                  onPress={() => openReading(firstReading.book, firstReading.chapter)}
                />
              ) : (
                <Button
                  small
                  variant="soft"
                  label={plan ? "Open" : "Plans"}
                  onPress={() => navigation.navigate("Tabs", { screen: "Study", params: { tab: "plan" } })}
                />
              )}
            </View>
            {plan ? <ProgressBar value={planProgress} /> : null}
            {planError ? (
              <BText variant="caption" color={t.danger}>
                Could not load your plan: {String(planError.message || planError)}
              </BText>
            ) : plan && !plan.readings.length && !planLoading ? (
              <BText variant="caption" color={t.secondary}>
                Your reading plan is complete.
              </BText>
            ) : null}
          </View>
        </Section>

        <Section index={4} reduced={reduced} style={{ gap: space.md }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <BText variant="title" style={{ fontSize: 20 }}>
              Stories
            </BText>
            <Pressable
              accessibilityRole="button"
              onPress={() => navigation.navigate("Tabs", { screen: "Stories" })}
              hitSlop={8}
              style={{ minHeight: 44, justifyContent: "center" }}
            >
              <BText variant="label" color={t.accent}>
                See all
              </BText>
            </Pressable>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: space.md }}
            style={{ marginHorizontal: -space.lg }}
          >
            <View style={{ width: space.lg - space.md }} />
            {STORY_IDS.map((id) => {
              const story = getStory(id);
              return story ? (
                <StoryTile
                  key={id}
                  story={story}
                  allowOnline={allowOnline}
                  onPress={() => navigation.navigate("Story", { id })}
                />
              ) : null;
            })}
            <View style={{ width: space.lg - space.md }} />
          </ScrollView>
        </Section>
      </ScrollView>
    </Screen>
  );
}

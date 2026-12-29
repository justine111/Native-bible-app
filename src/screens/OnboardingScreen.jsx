import React, { useCallback, useRef, useState } from "react";
import {
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedReaction,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import Ionicons from "../beui/Icon";
import { BText, Button, IconButton, fonts, radius, space, useTheme } from "../beui";
import PhotoHero from "../components/PhotoHero";
import { getDailyBackground } from "../data/dailyBackgrounds";
import { startReadingPlan } from "../db/queries";
import { useReducedMotionPreference } from "../hooks/use-reduced-motion";
import { useVersions } from "../hooks/useVersions";
import { completeOnboarding } from "../services/onboarding";
import { useSettings } from "../store/settings";

const STEPS = 4;
const PACES = [90, 180, 365];
const TOTAL_CHAPTERS = 1189;

const greeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
};

// One segment of the progress bar at the top. It fills as you swipe toward its page.
function ProgressSegment({ index, scrollX, width }) {
  const t = useTheme();
  const fill = useAnimatedStyle(() => {
    const progress =
      index === 0
        ? 1
        : interpolate(scrollX.value, [(index - 1) * width, index * width], [0, 1], Extrapolation.CLAMP);
    return { width: `${progress * 100}%` };
  });
  return (
    <View style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: t.line, overflow: "hidden" }}>
      <Animated.View style={[{ height: 4, borderRadius: 2, backgroundColor: t.accent }, fill]} />
    </View>
  );
}

// Moves its children a little slower than the page while swiping, which gives the slides depth.
function Parallax({ index, scrollX, width, depth, shrink, children, style }) {
  const reduced = useReducedMotionPreference();
  const animated = useAnimatedStyle(() => {
    const q = scrollX.value / width - index;
    return {
      transform: [
        { translateX: reduced ? 0 : q * width * depth },
        { scale: shrink && !reduced ? interpolate(q, [-1, 0, 1], [0.94, 1, 0.94], Extrapolation.CLAMP) : 1 },
      ],
    };
  });
  return <Animated.View style={[style, animated]}>{children}</Animated.View>;
}

function Heading({ eyebrow, title, body }) {
  return (
    <View style={{ gap: space.sm }}>
      <BText variant="caption" accent style={{ fontFamily: fonts.uiSemibold, letterSpacing: 1.2 }}>
        {eyebrow}
      </BText>
      <BText variant="display">{title}</BText>
      {body ? (
        <BText variant="body" soft>
          {body}
        </BText>
      ) : null}
    </View>
  );
}

function SlideFrame({ width, children }) {
  return (
    <ScrollView
      style={{ width }}
      contentContainerStyle={{ flexGrow: 1, padding: space.xl, paddingTop: space.md, gap: space.xl }}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  );
}

function Feature({ icon, title, body }) {
  const t = useTheme();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: space.md,
        padding: space.lg,
        borderRadius: radius.md,
        backgroundColor: t.surface,
        borderWidth: 1,
        borderColor: t.line,
      }}
    >
      <View
        style={{
          width: 44,
          height: 44,
          borderRadius: 12,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: t.accentSoft,
        }}
      >
        <Ionicons name={icon} size={22} color={t.accent} />
      </View>
      <View style={{ flex: 1 }}>
        <BText variant="heading">{title}</BText>
        <BText variant="caption" soft style={{ marginTop: 2 }}>
          {body}
        </BText>
      </View>
    </View>
  );
}

function Choice({ selected, onPress, label, style, children }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      style={({ pressed }) => [
        {
          borderRadius: radius.md,
          borderWidth: 1.5,
          borderColor: selected ? t.accent : t.line,
          backgroundColor: selected ? t.accentSoft : t.surface,
          opacity: pressed ? 0.9 : 1,
        },
        style,
      ]}
    >
      {children}
    </Pressable>
  );
}

function WelcomeSlide({ width, index, scrollX }) {
  return (
    <SlideFrame width={width}>
      <Parallax index={index} scrollX={scrollX} width={width} depth={0.2} shrink>
        <PhotoHero source={getDailyBackground()} style={{ height: 300 }}>
          <Image
            source={require("../../assets/img/versea.jpg")}
            style={{ width: 52, height: 52, borderRadius: 14 }}
          />
          <BText
            style={{ color: "#FFFFFF", fontFamily: fonts.display, fontSize: 34, lineHeight: 40, letterSpacing: -0.8 }}
          >
            Versea
          </BText>
        </PhotoHero>
      </Parallax>
      <Parallax index={index} scrollX={scrollX} width={width} depth={0.1}>
        <Heading
          eyebrow="WELCOME"
          title="Read, reflect, and grow."
          body="A calm space for Scripture, daily reflection, and a steady Bible habit."
        />
      </Parallax>
    </SlideFrame>
  );
}

function FeaturesSlide({ width, index, scrollX }) {
  return (
    <SlideFrame width={width}>
      <Parallax index={index} scrollX={scrollX} width={width} depth={0.1}>
        <Heading eyebrow="EVERYTHING IN ONE PLACE" title="Made for every day with the Word." />
      </Parallax>
      <Parallax index={index} scrollX={scrollX} width={width} depth={0.22} style={{ gap: space.md }}>
        <Feature icon="book-outline" title="Read" body="Move through every book and chapter, in the version you like." />
        <Feature icon="headset-outline" title="Listen" body="Hear any chapter with a narration voice you choose, even offline." />
        <Feature icon="create-outline" title="Reflect" body="Write notes and prayers, link verses and set reminders." />
        <Feature icon="flame-outline" title="Grow" body="Follow a reading plan and watch your streak build." />
      </Parallax>
    </SlideFrame>
  );
}

function SetupSlide({ width, index, scrollX, versions, version, setVersion, pace, setPace }) {
  const t = useTheme();
  return (
    <SlideFrame width={width}>
      <Parallax index={index} scrollX={scrollX} width={width} depth={0.1}>
        <Heading
          eyebrow="MAKE IT YOURS"
          title="Set up your reading."
          body="You can change both later in Settings and Study."
        />
      </Parallax>
      <Parallax index={index} scrollX={scrollX} width={width} depth={0.22} style={{ gap: space.xl }}>
        <View accessibilityRole="radiogroup" style={{ gap: space.sm }}>
          <BText variant="label">Bible version</BText>
          {versions.map((item) => {
            const selected = version === item.id;
            return (
              <Choice
                key={item.id}
                selected={selected}
                label={`${item.abbr}, ${item.name}`}
                onPress={() => setVersion(item.id)}
                style={{ flexDirection: "row", alignItems: "center", gap: space.md, padding: space.md }}
              >
                <View
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 12,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: selected ? t.accent : t.surfaceAlt,
                  }}
                >
                  <BText variant="label" color={selected ? t.onAccent : t.ink} style={{ fontSize: 13 }}>
                    {item.abbr}
                  </BText>
                </View>
                <View style={{ flex: 1 }}>
                  <BText variant="heading" numberOfLines={1}>
                    {item.name}
                  </BText>
                  {item.note ? (
                    <BText variant="caption" soft numberOfLines={1}>
                      {item.note}
                    </BText>
                  ) : null}
                </View>
                {selected ? <Ionicons name="checkmark-circle" size={22} color={t.accent} /> : null}
              </Choice>
            );
          })}
        </View>

        <View accessibilityRole="radiogroup" style={{ gap: space.sm }}>
          <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" }}>
            <BText variant="label">Read the whole Bible in</BText>
            <BText variant="caption" soft>
              Optional
            </BText>
          </View>
          <View style={{ flexDirection: "row", gap: space.sm }}>
            {PACES.map((days) => {
              const selected = pace === days;
              const perDay = Math.round(TOTAL_CHAPTERS / days);
              return (
                <Choice
                  key={days}
                  selected={selected}
                  label={`${days} days, about ${perDay} chapters a day`}
                  onPress={() => setPace(selected ? null : days)}
                  style={{ flex: 1, padding: space.md, gap: 4 }}
                >
                  <BText variant="title" style={{ fontSize: 20 }} color={selected ? t.accent : t.ink}>
                    {days}
                  </BText>
                  <BText variant="caption" soft>
                    days
                  </BText>
                  <BText variant="caption" color={selected ? t.accent : t.inkSoft} style={{ fontSize: 12 }}>
                    {perDay} a day
                  </BText>
                </Choice>
              );
            })}
          </View>
        </View>
      </Parallax>
    </SlideFrame>
  );
}

function NameSlide({ width, index, scrollX, name, setName, error, setError, inputRef, onSubmit }) {
  const t = useTheme();
  const initial = name.trim().slice(0, 1).toUpperCase();
  return (
    <SlideFrame width={width}>
      <Parallax index={index} scrollX={scrollX} width={width} depth={0.1}>
        <Heading eyebrow="ALMOST THERE" title="What should we call you?" body="Add your name to personalize Versea." />
      </Parallax>
      <Parallax index={index} scrollX={scrollX} width={width} depth={0.22} style={{ gap: space.lg }}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: space.lg,
            padding: space.lg,
            borderRadius: radius.md,
            backgroundColor: t.surface,
            borderWidth: 1,
            borderColor: t.line,
          }}
        >
          <View
            style={{
              width: 56,
              height: 56,
              borderRadius: 28,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: t.accentSoft,
            }}
          >
            {initial ? (
              <BText style={{ fontFamily: fonts.display, fontSize: 24, color: t.accent }}>{initial}</BText>
            ) : (
              <Ionicons name="sparkles-outline" size={26} color={t.accent} />
            )}
          </View>
          <View style={{ flex: 1 }}>
            <BText variant="caption" soft>
              {greeting()}
            </BText>
            <BText variant="title" numberOfLines={1}>
              {name.trim() || "friend"}
            </BText>
          </View>
        </View>
        <View>
          <TextInput
            ref={inputRef}
            value={name}
            onChangeText={(text) => {
              setName(text);
              if (error) setError("");
            }}
            onSubmitEditing={onSubmit}
            placeholder="Your name"
            autoCapitalize="words"
            autoCorrect={false}
            returnKeyType="done"
            maxLength={50}
            accessibilityLabel="Your name"
            placeholderTextColor={t.inkSoft}
            style={{
              borderColor: error ? t.danger : t.line,
              color: t.ink,
              backgroundColor: t.surface,
              borderWidth: 1,
              borderRadius: radius.md,
              paddingHorizontal: space.lg,
              fontSize: 16,
              fontFamily: fonts.ui,
              minHeight: 52,
            }}
          />
          {error ? (
            <BText variant="caption" color={t.danger} style={{ marginTop: space.sm }}>
              {error}
            </BText>
          ) : null}
        </View>
      </Parallax>
    </SlideFrame>
  );
}

export default function OnboardingScreen({ onComplete }) {
  const t = useTheme();
  const { width } = useWindowDimensions();
  const sliderRef = useRef(null);
  const inputRef = useRef(null);
  const scrollX = useSharedValue(0);
  const storedVersion = useSettings((s) => s.version);
  const applyVersion = useSettings((s) => s.setVersion);
  const [page, setPage] = useState(0);
  const [name, setName] = useState("");
  const { versions: allVersions } = useVersions();
  const offlineVersions = allVersions.filter((v) => v.source === "bundled");
  const versions = offlineVersions.length ? offlineVersions : allVersions;
  const [pickedVersion, setVersion] = useState(null);
  const version = pickedVersion || (versions.some((v) => v.id === storedVersion) ? storedVersion : versions[0]?.id);
  const [pace, setPace] = useState(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const onScroll = useAnimatedScrollHandler((event) => {
    scrollX.value = event.contentOffset.x;
  });

  const changePage = useCallback((next) => {
    setPage(next);
    if (next !== STEPS - 1) Keyboard.dismiss();
  }, []);

  useAnimatedReaction(
    () => Math.round(scrollX.value / width),
    (current, previous) => {
      if (current !== previous) scheduleOnRN(changePage, current);
    },
    [width]
  );

  const scrollToPage = (next) => {
    sliderRef.current?.scrollToOffset({ offset: next * width, animated: true });
  };

  const finish = async (enteredName, applyChoices) => {
    setSaving(true);
    setError("");
    try {
      if (applyChoices) {
        applyVersion(version);
        if (pace) await startReadingPlan(pace);
      }
      await completeOnboarding(enteredName);
      setSaving(false);
      onComplete();
    } catch (saveError) {
      console.warn("Could not save onboarding preferences.", saveError);
      setError("Could not save your details. Please try again.");
      setSaving(false);
    }
  };

  const handleGetStarted = () => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError("Please enter your name to continue.");
      inputRef.current?.focus();
      return;
    }
    finish(trimmedName, true);
  };

  const goNext = () => {
    if (page === STEPS - 1) {
      handleGetStarted();
      return;
    }
    scrollToPage(page + 1);
  };

  const slides = [
    { id: "welcome", Component: WelcomeSlide },
    { id: "features", Component: FeaturesSlide },
    { id: "setup", Component: SetupSlide },
    { id: "name", Component: NameSlide },
  ];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <View
          style={{
            minHeight: 52,
            flexDirection: "row",
            alignItems: "center",
            gap: space.sm,
            paddingHorizontal: space.sm,
          }}
        >
          <View style={{ width: 44 }}>
            {page > 0 ? (
              <IconButton icon="chevron-back" label="Previous step" disabled={saving} onPress={() => scrollToPage(page - 1)} />
            ) : null}
          </View>
          <View
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel={`Step ${page + 1} of ${STEPS}`}
            style={{ flex: 1, flexDirection: "row", gap: 6 }}
          >
            {slides.map((slide, index) => (
              <ProgressSegment key={slide.id} index={index} scrollX={scrollX} width={width} />
            ))}
          </View>
          <Button small variant="ghost" label="Skip" disabled={saving} onPress={() => finish(undefined, false)} />
        </View>

        <Animated.FlatList
          ref={sliderRef}
          data={slides}
          horizontal
          pagingEnabled
          bounces={false}
          scrollEventThrottle={16}
          onScroll={onScroll}
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyExtractor={(item) => item.id}
          getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
          renderItem={({ item, index }) => {
            const Slide = item.Component;
            return (
              <Slide
                width={width}
                index={index}
                scrollX={scrollX}
                name={name}
                setName={setName}
                error={error}
                setError={setError}
                inputRef={inputRef}
                onSubmit={handleGetStarted}
                versions={versions}
                version={version}
                setVersion={setVersion}
                pace={pace}
                setPace={setPace}
              />
            );
          }}
          style={{ flex: 1 }}
        />

        <View style={{ paddingHorizontal: space.xl, paddingBottom: space.lg, paddingTop: space.sm, gap: space.sm }}>
          <Button
            label={page === STEPS - 1 ? "Get started" : "Continue"}
            icon="arrow-forward"
            loading={saving}
            disabled={saving}
            onPress={goNext}
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
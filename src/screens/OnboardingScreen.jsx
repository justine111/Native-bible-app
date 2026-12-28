import React, { useRef, useState } from "react";
import {
  FlatList,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "../beui/Icon";
import {
  BText,
  Button,
  fonts,
  radius,
  space,
  useTheme,
} from "../beui";
import { completeOnboarding } from "../services/onboarding";

const SLIDES = [
  {
    id: "welcome",
    eyebrow: "WELCOME TO VERSEA",
    title: "Read, reflect, and grow.",
    body:
      "A calm space for Scripture reading, daily reflection, and building a steady Bible habit.",
  },
  {
    id: "features",
    eyebrow: "YOUR BIBLE, YOUR PACE",
    title: "Everything you need in one place.",
    body:
      "Use the bottom tabs to move between Today, Bible, Stories, Study, and Saved.",
  },
  {
    id: "profile",
    eyebrow: "MAKE IT YOURS",
    title: "What should we call you?",
    body:
      "Add your name to personalize your Versea experience.",
  },
];

function Feature({ icon, title, body, tint }) {
  const t = useTheme();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: space.md,
        padding: space.lg,
        borderRadius: radius.lg,
        backgroundColor: t.surface,
        borderWidth: 1,
        borderColor: t.line,
      }}
    >
      <View
        style={{
          width: 44,
          height: 44,
          borderRadius: 22,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: tint,
        }}
      >
        <Ionicons name={icon} size={22} color={t.accent} />
      </View>
      <View style={{ flex: 1 }}>
        <BText variant="label">{title}</BText>
        <BText variant="caption" soft style={{ marginTop: 2 }}>
          {body}
        </BText>
      </View>
    </View>
  );
}

function Slide({ slide, index, width, name, setName, error, setError, inputRef }) {
  const t = useTheme();

  return (
    <View
      style={{
        width,
        flex: 1,
        justifyContent: "center",
        paddingHorizontal: Math.max(space.xl, width * 0.075),
        paddingVertical: space.xxl,
      }}
    >
      <View style={{ width: "100%", maxWidth: 520, alignSelf: "center" }}>
        {index === 0 ? (
          <View style={{ alignItems: "center", marginBottom: space.xxl }}>
            <Image
              source={require("../../assets/img/versea.jpg")}
              style={{
                width: 112,
                height: 112,
                borderRadius: 28,
                marginBottom: space.xl,
              }}
            />
          </View>
        ) : null}

        {index === 1 ? (
          <View style={{ gap: space.md, marginBottom: space.xxl }}>
            <Feature
              icon="book-outline"
              title="Read"
              body="Move through books and chapters with ease."
              tint={t.accentSoft}
            />
            <Feature
              icon="headset-outline"
              title="Listen"
              body="Hear chapters with selectable narration voices."
              tint={t.accentSoft}
            />
            <Feature
              icon="bookmark-outline"
              title="Keep"
              body="Save verses, notes, and meaningful moments."
              tint={t.accentSoft}
            />
          </View>
        ) : null}

        {index === 2 ? (
          <View style={{ marginBottom: space.xxl }}>
            <View
              style={{
                width: 72,
                height: 72,
                borderRadius: 36,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: t.accentSoft,
                marginBottom: space.xl,
              }}
            >
              <Ionicons name="person-outline" size={34} color={t.accent} />
            </View>
          </View>
        ) : null}

        <BText
          variant="caption"
          accent
          style={{
            fontFamily: fonts.uiSemibold,
            letterSpacing: 1.2,
            marginBottom: space.sm,
          }}
        >
          {slide.eyebrow}
        </BText>
        <BText variant="display" style={{ marginBottom: space.md }}>
          {slide.title}
        </BText>
        <BText variant="body" soft>
          {slide.body}
        </BText>

        {index === 2 ? (
          <View style={{ marginTop: space.xxl }}>
            <TextInput
              ref={inputRef}
              value={name}
              onChangeText={(text) => {
                setName(text);
                if (error) setError("");
              }}
              placeholder="Enter your name"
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
                paddingVertical: space.md,
                fontSize: 16,
                fontFamily: fonts.ui,
                minHeight: 46,
              }}
            />
            {error ? (
              <BText
                variant="caption"
                color={t.danger}
                style={{ marginTop: space.sm }}
              >
                {error}
              </BText>
            ) : null}
          </View>
        ) : null}
      </View>
    </View>
  );
}

export default function OnboardingScreen({ onComplete }) {
  const t = useTheme();
  const { width, height } = useWindowDimensions();
  const sliderRef = useRef(null);
  const inputRef = useRef(null);
  const [page, setPage] = useState(0);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const finish = async (enteredName) => {
    setSaving(true);
    setError("");
    try {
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
      setError("Please enter your name.");
      inputRef.current?.focus();
      return;
    }
    finish(trimmedName);
  };

  const goNext = () => {
    if (page === SLIDES.length - 1) {
      handleGetStarted();
      return;
    }
    sliderRef.current?.scrollToOffset({
      offset: (page + 1) * width,
      animated: true,
    });
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <View
          style={{
            height: 52,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "flex-end",
            paddingHorizontal: space.lg,
          }}
        >
          <Button
            small
            variant="ghost"
            label="Skip"
            disabled={saving}
            onPress={() => finish()}
          />
        </View>

        <FlatList
          ref={sliderRef}
          data={SLIDES}
          horizontal
          pagingEnabled
          bounces={false}
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyExtractor={(item) => item.id}
          renderItem={({ item, index }) => (
            <Slide
              slide={item}
              index={index}
              width={width}
              name={name}
              setName={setName}
              error={error}
              setError={setError}
              inputRef={inputRef}
            />
          )}
          onMomentumScrollEnd={(event) => {
            const nextPage = Math.round(event.nativeEvent.contentOffset.x / width);
            setPage(nextPage);
          }}
          style={{ flex: 1 }}
          contentContainerStyle={{ minHeight: height - 52 }}
        />

        <View
          style={{
            paddingHorizontal: space.xl,
            paddingBottom: space.lg,
            gap: space.lg,
          }}
        >
          <View
            style={{
              flexDirection: "row",
              justifyContent: "center",
              gap: space.sm,
            }}
          >
            {SLIDES.map((slide, index) => (
              <Pressable
                key={slide.id}
                accessibilityRole="button"
                accessibilityLabel={`Go to slide ${index + 1}`}
                onPress={() =>
                  sliderRef.current?.scrollToOffset({
                    offset: index * width,
                    animated: true,
                  })
                }
                style={{
                  width: index === page ? 24 : 8,
                  height: 8,
                  borderRadius: 4,
                  backgroundColor:
                    index === page ? t.accent : t.line,
                }}
              />
            ))}
          </View>

          <Button
            label={page === SLIDES.length - 1 ? "Get Started" : "Next"}
            icon={page === SLIDES.length - 1 ? "arrow-forward" : "chevron-forward"}
            loading={saving}
            disabled={saving}
            onPress={goNext}
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

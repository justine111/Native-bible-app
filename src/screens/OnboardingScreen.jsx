import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
import { AppAlert as Alert } from "../services/appDialog";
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
import * as ImagePicker from "expo-image-picker";
import Ionicons from "../beui/Icon";
import { BText, Button, Chip, IconButton, fonts, radius, space, useTheme } from "../beui";
import { getDailyBackground } from "../data/dailyBackgrounds";
import { startReadingPlan } from "../db/queries";
import { useReducedMotionPreference } from "../hooks/use-reduced-motion";
import { useVersions } from "../hooks/useVersions";
import { completeOnboarding } from "../services/onboarding";
import { useSettings } from "../store/settings";

const STEPS = 4;
const PACES = [90, 180, 365];
const TOTAL_CHAPTERS = 1189;

// Styles listed at https://www.dicebear.com/styles/
export const DICEBEAR_STYLES = [
  { id: "lorelei", label: "Lorelei" },
  { id: "avataaars", label: "Avataaars" },
  { id: "notionists", label: "Notionists" },
  { id: "micah", label: "Micah" },
  { id: "thumbs", label: "Thumbs" },
  { id: "bottts", label: "Bottts" },
];

const FALLBACK_ONLINE_VERSIONS = [
  {
    id: "api:78a9f6124f344018-01",
    abbr: "NIV",
    name: "New International Version 2011",
    language: "en",
    note: "Online · API.Bible",
    source: "online",
    loaded: false,
  },
  {
    id: "api:d6e14a625393b4da-01",
    abbr: "NLT",
    name: "New Living Translation",
    language: "en",
    note: "Online · API.Bible",
    source: "online",
    loaded: false,
  },
  {
    id: "api:63097d2a0a2f7db3-01",
    abbr: "NKJV",
    name: "New King James Version",
    language: "en",
    note: "Online · API.Bible",
    source: "online",
    loaded: false,
  },
  {
    id: "esv:esv",
    abbr: "ESV",
    name: "English Standard Version",
    language: "en",
    note: "Online · Crossway",
    source: "online",
    loaded: false,
  },
];

export const buildDiceBearAvatarUrl = (style = "lorelei", seed = "versea-reader") => {
  const safeStyle = String(style ?? "lorelei").trim() || "lorelei";
  const safeSeed = String(seed ?? "versea-reader").trim() || "versea-reader";
  return `https://api.dicebear.com/9.x/${encodeURIComponent(safeStyle)}/png?seed=${encodeURIComponent(
    safeSeed.replace(/\s+/g, "-")
  )}`;
};

const greeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
};

function AvatarPreview({ avatar, name, size = 64 }) {
  const t = useTheme();
  const initial = String(name ?? "").trim().slice(0, 1).toUpperCase();

  if (avatar?.type === "photo" && avatar.uri) {
    return (
      <Image
        source={{ uri: avatar.uri }}
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: 1.5,
          borderColor: t.accent,
        }}
      />
    );
  }

  if (avatar?.type === "dicebear") {
    const uri = buildDiceBearAvatarUrl(avatar.style, avatar.seed || name || "versea-reader");
    return (
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          overflow: "hidden",
          borderWidth: 1.5,
          borderColor: t.accent,
          backgroundColor: t.accentSoft,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Image source={{ uri }} style={{ width: size, height: size }} resizeMode="cover" />
      </View>
    );
  }

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: t.accentSoft,
        borderWidth: 1,
        borderColor: t.line,
      }}
    >
      {initial ? (
        <BText style={{ fontFamily: fonts.display, fontSize: size * 0.4, color: t.accent }}>
          {initial}
        </BText>
      ) : (
        <Ionicons name="sparkles-outline" size={size * 0.44} color={t.accent} />
      )}
    </View>
  );
}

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
      contentContainerStyle={{
        flexGrow: 1,
        padding: space.xl,
        paddingTop: space.md,
        gap: space.xl,
        paddingBottom: space.xxl,
      }}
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
  const bgSource = getDailyBackground();
  return (
    <SlideFrame width={width}>
      <Parallax index={index} scrollX={scrollX} width={width} depth={0.2} shrink>
        <View
          style={{
            height: 260,
            borderRadius: radius.lg,
            overflow: "hidden",
            justifyContent: "flex-end",
            padding: space.xl,
            gap: space.sm,
          }}
        >
          <Image
            source={bgSource}
            resizeMode="cover"
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              width: "120%",
              height: "125%",
            }}
          />
          <View
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: "rgba(10, 18, 28, 0.42)",
            }}
          />
          <Image
            source={require("../../assets/img/versea.jpg")}
            style={{ width: 52, height: 52, borderRadius: 14 }}
          />
          <BText
            style={{
              color: "#FFFFFF",
              fontFamily: fonts.display,
              fontSize: 34,
              lineHeight: 40,
              letterSpacing: -0.8,
            }}
          >
            Versea
          </BText>
        </View>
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
        <Feature icon="book-outline" title="Read" body="Move through every book and chapter in offline or online versions." />
        <Feature icon="headset-outline" title="Listen" body="Hear any chapter with a narration voice you choose, even offline." />
        <Feature icon="create-outline" title="Reflect" body="Write notes and prayers, link verses and set reminders." />
        <Feature icon="flame-outline" title="Grow" body="Follow a reading plan and watch your streak build." />
      </Parallax>
    </SlideFrame>
  );
}

function SetupSlide({
  width,
  index,
  scrollX,
  versions,
  version,
  setVersion,
  pace,
  setPace,
  versionFilter,
  setVersionFilter,
  allowOnlineContent,
  onEnableOnline,
  onlineError,
}) {
  const t = useTheme();
  const filteredVersions = useMemo(() => {
    if (versionFilter === "online") return versions.filter((v) => v.source === "online");
    if (versionFilter === "offline") return versions.filter((v) => v.source !== "online");
    return versions;
  }, [versions, versionFilter]);

  return (
    <SlideFrame width={width}>
      <Parallax index={index} scrollX={scrollX} width={width} depth={0.1}>
        <Heading
          eyebrow="MAKE IT YOURS"
          title="Set up your reading."
          body="Choose an offline or online Bible version and an optional reading pace."
        />
      </Parallax>

      <Parallax index={index} scrollX={scrollX} width={width} depth={0.22} style={{ gap: space.xl }}>
        <View accessibilityRole="radiogroup" style={{ gap: space.sm }}>
          <View style={{ gap: space.xs }}>
            <BText variant="label">Bible version</BText>
            <View style={{ flexDirection: "row", gap: space.xs }}>
              {[
                ["all", "All"],
                ["offline", "Offline"],
                ["online", "Online"],
              ].map(([id, label]) => (
                <Chip
                  key={id}
                  label={label}
                  selected={versionFilter === id}
                  onPress={() => {
                    setVersionFilter(id);
                    if (id === "online" && !allowOnlineContent && onEnableOnline) {
                      onEnableOnline();
                    }
                  }}
                />
              ))}
            </View>
          </View>

          {versionFilter === "online" && !allowOnlineContent ? (
            <View
              style={{
                padding: space.md,
                borderRadius: radius.md,
                backgroundColor: t.surface,
                borderWidth: 1,
                borderColor: t.line,
                gap: space.xs,
              }}
            >
              <BText variant="caption" soft>
                Online Bible access is off. Enabling it lets you load API.Bible, Crossway, and YouVersion editions.
              </BText>
              <Button small variant="soft" label="Enable online content" onPress={onEnableOnline} />
            </View>
          ) : null}

          {onlineError && versionFilter === "online" ? (
            <BText variant="caption" soft>
              Showing preview catalog ({String(onlineError.message || onlineError)}).
            </BText>
          ) : null}

          {filteredVersions.map((item) => {
            const selected = version === item.id;
            const isOnline = item.source === "online";
            return (
              <Choice
                key={item.id}
                selected={selected}
                label={`${item.abbr}, ${item.name}, ${isOnline ? "Online" : "Offline"}`}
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
                <View style={{ flex: 1, gap: 2 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: space.xs }}>
                    <BText variant="heading" numberOfLines={1} style={{ flex: 1 }}>
                      {item.name}
                    </BText>
                    <View
                      style={{
                        paddingHorizontal: 6,
                        paddingVertical: 2,
                        borderRadius: 6,
                        backgroundColor: isOnline ? t.surfaceAlt : t.accentSoft,
                      }}
                    >
                      <BText variant="caption" color={isOnline ? t.inkSoft : t.accent} style={{ fontSize: 10 }}>
                        {isOnline ? "Online" : "Offline"}
                      </BText>
                    </View>
                  </View>
                  {item.note || item.language ? (
                    <BText variant="caption" soft numberOfLines={1}>
                      {[item.language?.toUpperCase(), item.note].filter(Boolean).join(" · ")}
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

function ProfileSlide({
  width,
  index,
  scrollX,
  name,
  setName,
  email,
  setEmail,
  address,
  setAddress,
  churchName,
  setChurchName,
  avatar,
  setAvatar,
  error,
  setError,
  inputRef,
  onSubmit,
  onPickPhoto,
}) {
  const t = useTheme();
  const seed =
    String(email || name || "versea-reader").trim().toLowerCase().replace(/\s+/g, "-") ||
    "versea-reader";

  const fieldStyle = {
    borderColor: t.line,
    color: t.ink,
    backgroundColor: t.surface,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: space.lg,
    fontSize: 15,
    fontFamily: fonts.ui,
    minHeight: 48,
  };

  return (
    <SlideFrame width={width}>
      <Parallax index={index} scrollX={scrollX} width={width} depth={0.1}>
        <Heading
          eyebrow="ALMOST THERE"
          title="Set up your profile."
          body="Add your details and an optional profile image. Everything stays editable in Settings."
        />
      </Parallax>

      <Parallax index={index} scrollX={scrollX} width={width} depth={0.22} style={{ gap: space.lg }}>
        {/* Live Profile Preview Card */}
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
          <AvatarPreview avatar={avatar} name={name} size={64} />
          <View style={{ flex: 1, gap: 2 }}>
            <BText variant="caption" soft>
              {greeting()}
            </BText>
            <BText variant="title" numberOfLines={1}>
              {String(name ?? "").trim() || "friend"}
            </BText>
            <BText variant="caption" soft numberOfLines={1}>
              {String(email ?? "").trim() ||
                (avatar.type === "photo"
                  ? "Custom photo"
                  : avatar.type === "dicebear"
                  ? `DiceBear · ${avatar.style}`
                  : "Initials")}
            </BText>
            {String(churchName ?? "").trim() ? (
              <BText variant="caption" accent numberOfLines={1}>
                {String(churchName).trim()}
              </BText>
            ) : null}
          </View>
        </View>

        {/* Profile Image Picker */}
        <View style={{ gap: space.sm }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <BText variant="label">Profile image</BText>
            <BText variant="caption" soft>
              Optional
            </BText>
          </View>

          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
            <Button
              small
              variant={avatar.type === "photo" ? "primary" : "soft"}
              icon="image-outline"
              label={avatar.type === "photo" ? "Change photo" : "Upload photo"}
              onPress={onPickPhoto}
            />
            <Button
              small
              variant={avatar.type === "dicebear" ? "primary" : "soft"}
              icon="happy-outline"
              label="DiceBear"
              onPress={() =>
                setAvatar({
                  type: "dicebear",
                  style: avatar.style || "lorelei",
                  seed,
                  uri: buildDiceBearAvatarUrl(avatar.style || "lorelei", seed),
                })
              }
            />
            {avatar.type !== "initials" ? (
              <Button
                small
                variant="ghost"
                label="Initials"
                onPress={() => setAvatar({ type: "initials", style: "lorelei", seed, uri: null })}
              />
            ) : null}
          </View>

          {avatar.type === "dicebear" ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.xs, paddingTop: space.xs }}>
              {DICEBEAR_STYLES.map((styleItem) => (
                <Chip
                  key={styleItem.id}
                  label={styleItem.label}
                  selected={avatar.style === styleItem.id}
                  onPress={() =>
                    setAvatar({
                      type: "dicebear",
                      style: styleItem.id,
                      seed,
                      uri: buildDiceBearAvatarUrl(styleItem.id, seed),
                    })
                  }
                />
              ))}
            </View>
          ) : null}
        </View>

        {/* Display Name */}
        <View style={{ gap: space.xs }}>
          <BText variant="label">Display name</BText>
          <TextInput
            ref={inputRef}
            value={name}
            onChangeText={(text) => {
              setName(text);
              if (error) setError("");
            }}
            placeholder="Your name"
            autoCapitalize="words"
            autoCorrect={false}
            returnKeyType="next"
            maxLength={50}
            accessibilityLabel="Display name"
            placeholderTextColor={t.inkSoft}
            style={[fieldStyle, { borderColor: error ? t.danger : t.line, minHeight: 52, fontSize: 16 }]}
          />
          {error ? (
            <BText variant="caption" color={t.danger}>
              {error}
            </BText>
          ) : null}
        </View>

        {/* Email */}
        <View style={{ gap: space.xs }}>
          <BText variant="label">Email</BText>
          <TextInput
            value={email}
            onChangeText={(text) => {
              setEmail(text);
              if (avatar.type === "dicebear") {
                const nextSeed =
                  String(text || name || "versea-reader").trim().toLowerCase().replace(/\s+/g, "-") ||
                  "versea-reader";
                setAvatar((prev) => ({
                  ...prev,
                  seed: nextSeed,
                  uri: buildDiceBearAvatarUrl(prev.style || "lorelei", nextSeed),
                }));
              }
            }}
            placeholder="you@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="next"
            maxLength={100}
            accessibilityLabel="Email"
            placeholderTextColor={t.inkSoft}
            style={fieldStyle}
          />
        </View>

        {/* Address (optional) */}
        <View style={{ gap: space.xs }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <BText variant="label">Address</BText>
            <BText variant="caption" soft>
              Optional
            </BText>
          </View>
          <TextInput
            value={address}
            onChangeText={setAddress}
            placeholder="City, province or street"
            autoCapitalize="words"
            returnKeyType="next"
            maxLength={120}
            accessibilityLabel="Address"
            placeholderTextColor={t.inkSoft}
            style={fieldStyle}
          />
        </View>

        {/* Church Name (optional) */}
        <View style={{ gap: space.xs }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <BText variant="label">Church name</BText>
            <BText variant="caption" soft>
              Optional
            </BText>
          </View>
          <TextInput
            value={churchName}
            onChangeText={setChurchName}
            onSubmitEditing={onSubmit}
            placeholder="Your local church"
            autoCapitalize="words"
            returnKeyType="done"
            maxLength={80}
            accessibilityLabel="Church name"
            placeholderTextColor={t.inkSoft}
            style={fieldStyle}
          />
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
  const allowOnlineContent = useSettings((s) => s.allowOnlineContent);
  const setAllowOnlineContent = useSettings((s) => s.setAllowOnlineContent);

  const [page, setPage] = useState(0);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [churchName, setChurchName] = useState("");
  const [versionFilter, setVersionFilter] = useState("all");
  const [avatar, setAvatar] = useState({
    type: "dicebear",
    style: "lorelei",
    seed: "versea-reader",
    uri: buildDiceBearAvatarUrl("lorelei", "versea-reader"),
  });

  const { versions: rawVersions, refresh, onlineError } = useVersions();
  const versions = useMemo(() => {
    const hasOnline = rawVersions.some((v) => v.source === "online");
    if (hasOnline) return rawVersions;
    const existingIds = new Set(rawVersions.map((v) => v.id));
    const extras = FALLBACK_ONLINE_VERSIONS.filter((v) => !existingIds.has(v.id));
    return [...rawVersions, ...extras];
  }, [rawVersions]);

  const [pickedVersion, setVersion] = useState(null);
  const version =
    pickedVersion ||
    (versions.some((v) => v.id === storedVersion) ? storedVersion : versions[0]?.id);

  const [pace, setPace] = useState(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (allowOnlineContent) {
      refresh();
    }
  }, [allowOnlineContent, refresh]);

  const handleEnableOnline = useCallback(() => {
    setAllowOnlineContent(true);
    setTimeout(() => {
      refresh();
    }, 0);
  }, [refresh, setAllowOnlineContent]);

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

  const handlePickPhoto = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert("Permission needed", "Allow photo library access to set a custom profile image.");
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });
      if (result.canceled || !result.assets?.length) return;
      setAvatar((prev) => ({
        ...prev,
        type: "photo",
        uri: result.assets[0].uri,
      }));
    } catch (pickError) {
      Alert.alert("Could not pick image", String(pickError.message || pickError));
    }
  };

  const finish = async (enteredName, applyChoices) => {
    setSaving(true);
    setError("");
    try {
      if (applyChoices && version) {
        const chosen = versions.find((v) => v.id === version);
        if (chosen?.source === "online") setAllowOnlineContent(true);
        applyVersion(version);
        if (pace) await startReadingPlan(pace);
      }

      const profilePayload = enteredName
        ? {
            name: enteredName,
            email: String(email ?? "").trim(),
            address: String(address ?? "").trim(),
            churchName: String(churchName ?? "").trim(),
            avatarType: avatar.type,
            avatarStyle: avatar.style,
            avatarSeed: avatar.seed,
            avatarUri: avatar.uri,
          }
        : undefined;

      await completeOnboarding(profilePayload);
      setSaving(false);
      onComplete();
    } catch (saveError) {
      console.warn("Could not save onboarding preferences.", saveError);
      setError("Could not save your details. Please try again.");
      setSaving(false);
    }
  };

  const handleGetStarted = () => {
    const trimmedName = String(name ?? "").trim();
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
    { id: "profile", Component: ProfileSlide },
  ];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }} edges={["top", "bottom"]}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <View
          style={{
            minHeight: 52,
            flexDirection: "row",
            alignItems: "center",
            gap: space.sm,
            paddingHorizontal: space.md,
            paddingTop: space.xs,
          }}
        >
          <View style={{ width: 44 }}>
            {page > 0 ? (
              <IconButton
                icon="chevron-back"
                label="Previous step"
                disabled={saving}
                onPress={() => scrollToPage(page - 1)}
              />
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
                email={email}
                setEmail={setEmail}
                address={address}
                setAddress={setAddress}
                churchName={churchName}
                setChurchName={setChurchName}
                avatar={avatar}
                setAvatar={setAvatar}
                onPickPhoto={handlePickPhoto}
                error={error}
                setError={setError}
                inputRef={inputRef}
                onSubmit={handleGetStarted}
                versions={versions}
                version={version}
                setVersion={setVersion}
                pace={pace}
                setPace={setPace}
                versionFilter={versionFilter}
                setVersionFilter={setVersionFilter}
                allowOnlineContent={allowOnlineContent}
                onEnableOnline={handleEnableOnline}
                onlineError={onlineError}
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
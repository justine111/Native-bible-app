import React, { useMemo, useState } from "react";
import {
  FlatList,
  Pressable,
  ScrollView,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import Ionicons from "../beui/Icon";
import {
  BText,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Chip,
  EmptyState,
  fonts,
  Screen,
  radius,
  space,
  useTheme,
} from "../beui";
import { IconButton } from "../components/vui";
import { formatRef } from "../data/books";
import { getStoryVideoThumbnail, storiesByTestament } from "../data/stories";
import { useSettings } from "../store/settings";
import StoryCover from "../components/StoryCover";
import PhotoHero from "../components/PhotoHero";
import { getStoriesHeroImage, getStoryHeroImage } from "../data/heroImages";

// One story in the two-column grid. Every card has the same height: the image is
// 16:9 and fills the full card width, and the text block has fixed line counts.
function StoryGridCard({ item, cardWidth, allowOnlineContent, onPress }) {
  const t = useTheme();
  const thumbnail = allowOnlineContent ? getStoryVideoThumbnail(item.id) : null;
  const reference = formatRef(item.book, item.chapter, item.verseStart, item.verseEnd);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${item.title}. ${reference}`}
      style={({ pressed }) => ({
        width: cardWidth,
        overflow: "hidden",
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: t.line,
        backgroundColor: pressed ? t.surfaceAlt : t.surface,
        shadowColor: t.ink,
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: t.mode === "dark" ? 0.16 : 0.06,
        shadowRadius: 10,
        elevation: 2,
      })}
    >
      <View style={{ width: "100%" }}>
        <StoryCover
          story={item}
          showTitle={false}
          aspectRatio={16 / 9}
          thumbnail={thumbnail}
          fallbackSource={getStoryHeroImage(item.id)}
        />
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            right: space.sm,
            bottom: space.sm,
            width: 32,
            height: 32,
            alignItems: "center",
            justifyContent: "center",
            borderRadius: 16,
            backgroundColor: t.accent,
          }}
        >
          <Ionicons name="play" size={16} color={t.onAccent} />
        </View>
      </View>
      <View style={{ padding: space.md, gap: 4 }}>
        <BText
          accessibilityRole="header"
          numberOfLines={2}
          style={{
            minHeight: 40,
            fontFamily: fonts.heading,
            fontSize: 16,
            lineHeight: 20,
            fontWeight: "600",
            color: t.cardTitle || t.ink,
          }}
        >
          {item.title}
        </BText>
        <BText variant="caption" color={t.accent} numberOfLines={1}>
          {reference}
        </BText>
        <BText variant="caption" soft numberOfLines={3} style={{ minHeight: 54, lineHeight: 18 }}>
          {item.summary}
        </BText>
      </View>
    </Pressable>
  );
}

export default function StoriesScreen({ navigation }) {
  const t = useTheme();
  const { width } = useWindowDimensions();
  const allowOnlineContent = useSettings((state) => state.allowOnlineContent);
  const cardWidth = Math.floor((width - space.lg * 2 - space.md) / 2);
  const [testament, setTestament] = useState("OT");
  const [mode, setMode] = useState("stories");
  const [filter, setFilter] = useState("");

  const stories = useMemo(() => {
    const q = filter.trim().toLowerCase();
    const matches = storiesByTestament(testament).filter(
      (s) =>
        !q ||
        s.title.toLowerCase().includes(q) ||
        s.summary.toLowerCase().includes(q),
    );
    return mode === "timeline"
      ? matches
          .slice()
          .sort(
            (a, b) =>
              a.book - b.book ||
              a.chapter - b.chapter ||
              a.verseStart - b.verseStart,
          )
      : matches;
  }, [testament, filter, mode]);

  return (
    <Screen edges={[]}>
      <FlatList
        key={mode}
        data={stories}
        numColumns={mode === "timeline" ? 1 : 2}
        keyExtractor={(s) => s.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingHorizontal: space.lg,
          paddingBottom: space.xxl,
          gap: space.md,
        }}
        columnWrapperStyle={mode === "timeline" ? undefined : { gap: space.md }}
        ListHeaderComponent={
          <View style={{ marginHorizontal: -space.lg, marginBottom: space.sm }}>
            <PhotoHero
              source={getStoriesHeroImage(testament)}
              variant="background"
              style={{ height: 340 }}
            >
              <BText
                variant="caption"
                color="#F2C46D"
                style={{ letterSpacing: 1.4, textTransform: "uppercase" }}
              >
                Walk through Scripture
              </BText>
              <BText
                variant="display"
                color="#F4F1EA"
                style={{ fontSize: 36, lineHeight: 44 }}
              >
                Stories
              </BText>
              <BText variant="caption" color="#E2E0DA">
                People, places, and promises that shape our faith.
              </BText>
            </PhotoHero>
            <View
              style={{
                paddingHorizontal: space.lg,
                paddingTop: space.md,
                gap: space.md,
              }}
            >
              <View style={{ flexDirection: "row", gap: space.sm }}>
                <Chip
                  label="Stories"
                  selected={mode === "stories"}
                  onPress={() => setMode("stories")}
                />
                <Chip
                  label="Timeline"
                  selected={mode === "timeline"}
                  onPress={() => setMode("timeline")}
                />
              </View>
              {mode === "timeline" ? (
                <BText variant="caption" soft>
                  Ordered by Bible passage; dates are not supplied by the
                  current story data.
                </BText>
              ) : null}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: space.sm }}
              >
                <Chip
                  label="Old Testament"
                  selected={testament === "OT"}
                  onPress={() => setTestament("OT")}
                />
                <Chip
                  label="New Testament"
                  selected={testament === "NT"}
                  onPress={() => setTestament("NT")}
                />
              </ScrollView>
              <View
                style={{
                  minHeight: 48,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: space.sm,
                  paddingHorizontal: space.md,
                  borderWidth: 1,
                  borderColor: t.line,
                  borderRadius: 20,
                  backgroundColor: t.surface,
                }}
              >
                <Ionicons name="search" size={18} color={t.inkSoft} />
                <TextInput
                  accessibilityLabel="Find a story"
                  placeholder="Search stories"
                  placeholderTextColor={t.inkSoft}
                  value={filter}
                  onChangeText={setFilter}
                  autoCorrect={false}
                  returnKeyType="search"
                  style={{
                    flex: 1,
                    paddingVertical: space.sm,
                    color: t.ink,
                    fontFamily: fonts.ui,
                    fontSize: 14,
                  }}
                />
                {filter ? (
                  <IconButton
                    icon="close"
                    size={18}
                    color={t.inkSoft}
                    onPress={() => setFilter("")}
                    label="Clear story search"
                  />
                ) : null}
              </View>
              <BText variant="caption" soft>
                {stories.length} {stories.length === 1 ? "story" : "stories"}
              </BText>
            </View>
          </View>
        }
        ListEmptyComponent={
          <EmptyState
            icon="search"
            title="No stories match"
            body="Try a different word."
          />
        }
        renderItem={({ item }) =>
          mode === "timeline" ? (
            <View style={{ flexDirection: "row", gap: space.md }}>
              <View style={{ width: 18, alignItems: "center" }}>
                <View style={{ width: 2, flex: 1, backgroundColor: t.line }} />
                <View
                  style={{
                    position: "absolute",
                    top: 16,
                    width: 12,
                    height: 12,
                    borderRadius: 6,
                    backgroundColor: t.accent,
                  }}
                />
              </View>
              <Card
                accessibilityRole="button"
                onPress={() => navigation.navigate("Story", { id: item.id })}
                size="compact"
                style={{ flex: 1, marginBottom: space.sm }}
              >
                <CardHeader>
                  <CardTitle>{item.title}</CardTitle>
                </CardHeader>
                <CardContent style={{ gap: space.xs }}>
                  <BText variant="caption" color={t.accent}>
                    {formatRef(
                      item.book,
                      item.chapter,
                      item.verseStart,
                      item.verseEnd,
                    )}
                  </BText>
                  <CardDescription>{item.summary}</CardDescription>
                </CardContent>
              </Card>
            </View>
          ) : (
            <StoryGridCard
              item={item}
              cardWidth={cardWidth}
              allowOnlineContent={allowOnlineContent}
              onPress={() => navigation.navigate("Story", { id: item.id })}
            />
          )
        }
      />
    </Screen>
  );
}

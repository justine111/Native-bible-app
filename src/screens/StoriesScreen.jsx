import React, { useMemo, useState } from "react";
import { FlatList, Pressable, ScrollView, TextInput, View, useWindowDimensions } from "react-native";
import Ionicons from "../beui/Icon";
import { BText, Chip, EmptyState, IconButton, Screen, fonts, radius, space, useTheme } from "../beui";
import { formatRef } from "../data/books";
import { getStoryVideoThumbnail, storiesByTestament } from "../data/stories";
import { getStoriesHeroImage, getStoryHeroImage } from "../data/heroImages";
import { useSettings } from "../store/settings";
import StoryCover from "../components/StoryCover";
import PhotoHero from "../components/PhotoHero";

function StoryGridCard({ item, cardWidth, allowOnlineContent, onPress }) {
  const t = useTheme();
  const thumbnail = getStoryVideoThumbnail(item.id);
  const ref = formatRef(item.book, item.chapter, item.verseStart, item.verseEnd);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${item.title}. ${ref}`}
      style={({ pressed }) => ({
        width: cardWidth,
        borderRadius: radius.lg,
        overflow: "hidden",
        borderWidth: 1,
        borderColor: t.line,
        backgroundColor: pressed ? t.surfaceAlt : t.surface,
      })}
    >
      <View>
        <StoryCover
          story={item}
          aspectRatio={16 / 9}
          showTitle={false}
          thumbnail={thumbnail}
          allowOnlineContent={allowOnlineContent}
          fallbackSource={getStoryHeroImage(item.id)}
        />
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            right: space.sm,
            bottom: space.sm,
            width: 30,
            height: 30,
            borderRadius: 15,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: t.accent,
          }}
        >
          <Ionicons name="play" size={14} color={t.onAccent} />
        </View>
      </View>
      <View style={{ padding: space.md, gap: 4 }}>
        <BText numberOfLines={2} style={{ fontFamily: fonts.heading, fontSize: 15, lineHeight: 20, minHeight: 40 }}>
          {item.title}
        </BText>
        <BText variant="caption" color={t.accent} numberOfLines={1}>
          {ref}
        </BText>
        <BText variant="caption" soft numberOfLines={2} style={{ minHeight: 36, lineHeight: 18 }}>
          {item.summary}
        </BText>
      </View>
    </Pressable>
  );
}

export default function StoriesScreen({ navigation }) {
  const t = useTheme();
  const { width } = useWindowDimensions();
  const allowOnlineContent = useSettings((s) => s.allowOnlineContent);

  const [testament, setTestament] = useState("OT");
  const [mode, setMode] = useState("stories");
  const [query, setQuery] = useState("");

  const columns = mode === "timeline" ? 1 : width >= 900 ? 3 : 2;
  const cardWidth = Math.floor((width - space.lg * 2 - space.md * (columns - 1)) / columns);

  const stories = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = storiesByTestament(testament).filter(
      (s) => !q || s.title.toLowerCase().includes(q) || s.summary.toLowerCase().includes(q)
    );
    return mode === "timeline"
      ? [...list].sort((a, b) => a.book - b.book || a.chapter - b.chapter || a.verseStart - b.verseStart)
      : list;
  }, [testament, query, mode]);

  return (
    <Screen edges={[]}>
      <FlatList
        key={`${mode}:${columns}`}
        data={stories}
        numColumns={columns}
        keyExtractor={(s) => s.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: space.xxl, gap: space.md }}
        columnWrapperStyle={columns === 1 ? undefined : { gap: space.md }}
        ListHeaderComponent={
          <View style={{ marginHorizontal: -space.lg, marginBottom: space.xs, gap: space.md }}>
            <PhotoHero source={getStoriesHeroImage(testament)} variant="background" style={{ height: 210 }}>
              <BText variant="caption" color="#E5B85C" style={{ letterSpacing: 1.2, textTransform: "uppercase" }}>
                Scripture narratives
              </BText>
              <BText variant="display" color="#FFFFFF" style={{ fontSize: 28, lineHeight: 34 }}>
                Stories
              </BText>
              <BText variant="caption" color="#E7ECF6">
                People, places, and promises across Scripture.
              </BText>
            </PhotoHero>

            <View style={{ paddingHorizontal: space.lg, gap: space.sm }}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
                <Chip label="Grid" selected={mode === "stories"} onPress={() => setMode("stories")} />
                <Chip label="Timeline" selected={mode === "timeline"} onPress={() => setMode("timeline")} />
                <Chip label="Old Testament" selected={testament === "OT"} onPress={() => setTestament("OT")} />
                <Chip label="New Testament" selected={testament === "NT"} onPress={() => setTestament("NT")} />
              </ScrollView>

              <View
                style={{
                  minHeight: 46,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: space.sm,
                  paddingHorizontal: space.md,
                  borderWidth: 1,
                  borderColor: t.line,
                  borderRadius: radius.md,
                  backgroundColor: t.surface,
                }}
              >
                <Ionicons name="search" size={18} color={t.inkSoft} />
                <TextInput
                  placeholder="Search stories"
                  placeholderTextColor={t.inkSoft}
                  value={query}
                  onChangeText={setQuery}
                  autoCorrect={false}
                  style={{ flex: 1, color: t.ink, fontFamily: fonts.ui, fontSize: 15 }}
                />
                {query ? <IconButton icon="close" size={18} color={t.inkSoft} onPress={() => setQuery("")} label="Clear" /> : null}
              </View>

              <BText variant="caption" soft>
                {stories.length} {stories.length === 1 ? "story" : "stories"}
              </BText>
            </View>
          </View>
        }
        ListEmptyComponent={<EmptyState icon="search" title="No stories match" body="Try another keyword or testament." />}
        renderItem={({ item }) =>
          mode === "timeline" ? (
            <Pressable
              onPress={() => navigation.navigate("Story", { id: item.id })}
              style={({ pressed }) => ({
                flexDirection: "row",
                gap: space.md,
                padding: space.md,
                borderRadius: radius.md,
                borderWidth: 1,
                borderColor: t.line,
                backgroundColor: pressed ? t.surfaceAlt : t.surface,
              })}
            >
              <View style={{ width: 8, borderRadius: 4, backgroundColor: t.accent }} />
              <View style={{ flex: 1, gap: 4 }}>
                <BText variant="heading">{item.title}</BText>
                <BText variant="caption" color={t.accent}>
                  {formatRef(item.book, item.chapter, item.verseStart, item.verseEnd)}
                </BText>
                <BText variant="caption" soft numberOfLines={2}>
                  {item.summary}
                </BText>
              </View>
            </Pressable>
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
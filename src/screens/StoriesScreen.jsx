import React, { useMemo, useState } from "react";
import { FlatList, Image, Platform, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import {
  BText,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Field,
  Screen,
  Tabs,
  TabsList,
  TabsTrigger,
  space,
  useTheme,
} from "../beui";
import { formatRef } from "../data/books";
import { getStoryVideoThumbnail, storiesByTestament } from "../data/stories";
import { useSettings } from "../store/settings";

export default function StoriesScreen({ navigation }) {
  const t = useTheme();
  const allowOnlineContent = useSettings((state) => state.allowOnlineContent);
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
      ? matches.slice().sort((a, b) => a.book - b.book || a.chapter - b.chapter || a.verseStart - b.verseStart)
      : matches;
  }, [testament, filter, mode]);

  return (
    <Screen>
      <FlatList
        key={mode}
        data={stories}
        numColumns={mode === "timeline" ? 1 : 2}
        keyExtractor={(s) => s.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: space.lg, gap: space.md }}
        columnWrapperStyle={mode === "timeline" ? undefined : { gap: space.md }}
        ListHeaderComponent={
          <View style={{ gap: space.md, marginBottom: space.sm }}>
            <BText variant="display">Stories</BText>
            <Tabs value={mode} onValueChange={setMode} variant="segment">
              <TabsList className="w-full" stretch>
                <TabsTrigger value="stories">Stories</TabsTrigger>
                <TabsTrigger value="timeline">Timeline</TabsTrigger>
              </TabsList>
            </Tabs>
            {mode === "timeline" ? (
              <BText variant="caption" soft>Ordered by Bible passage; dates are not supplied by the current story data.</BText>
            ) : null}
            <Tabs
              value={testament}
              onValueChange={setTestament}
              variant="segment"
            >
              <TabsList className="w-full">
                <TabsTrigger value="OT">Old Testament</TabsTrigger>
                <TabsTrigger value="NT">New Testament</TabsTrigger>
              </TabsList>
            </Tabs>
            <Field
              placeholder="Find a story"
              value={filter}
              onChangeText={setFilter}
              autoCorrect={false}
            />
          </View>
        }
        ListEmptyComponent={
          <EmptyState
            icon="search"
            title="No stories match"
            body="Try a different word."
          />
        }
        renderItem={({ item }) => (
          mode === "timeline" ? (
            <View style={{ flexDirection: "row", gap: space.md }}>
              <View style={{ width: 18, alignItems: "center" }}>
                <View style={{ width: 2, flex: 1, backgroundColor: t.line }} />
                <View style={{ position: "absolute", top: 16, width: 12, height: 12, borderRadius: 6, backgroundColor: t.accent }} />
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
                    {formatRef(item.book, item.chapter, item.verseStart, item.verseEnd)}
                  </BText>
                  <CardDescription>{item.summary}</CardDescription>
                </CardContent>
              </Card>
            </View>
          ) : (
          <View style={{ width: "48%", minWidth: 0, paddingVertical: 0.2 }}>
            <Card
              accessibilityRole="button"
              onPress={() => navigation.navigate("Story", { id: item.id })}
              size="compact"
              style={{
                backgroundColor: t.surface,
                borderColor: t.line,
                paddingTop: 0,
                paddingBottom: space.md,
                gap: space.sm,
                shadowColor: t.ink,
                shadowOffset: { width: 0, height: 3 },
                shadowOpacity: t.mode === "dark" ? 0.16 : 0.06,
                shadowRadius: 10,
                elevation: 2,
                ...(Platform.OS === "web"
                  ? { backgroundImage: t.cardGradient }
                  : { experimental_backgroundImage: t.cardGradient }),
              }}
            >
              <View style={{ position: "relative" }}>
                {allowOnlineContent && getStoryVideoThumbnail(item.id) ? (
                  <Image
                    source={{ uri: getStoryVideoThumbnail(item.id) }}
                    resizeMode="cover"
                    style={{
                      width: "100%",
                      aspectRatio: 1.7,
                      borderTopLeftRadius: 23,
                      borderTopRightRadius: 23,
                      backgroundColor: t.surfaceAlt,
                    }}
                  />
                ) : (
                  <View
                    style={{
                      width: "100%",
                      aspectRatio: 1.7,
                      alignItems: "center",
                      justifyContent: "center",
                      gap: space.xs,
                      overflow: "hidden",
                      borderTopLeftRadius: 23,
                      borderTopRightRadius: 23,
                      backgroundColor: t.header,
                    }}
                  >
                    <View
                      style={{
                        position: "absolute",
                        width: 116,
                        height: 116,
                        borderRadius: 58,
                        right: -34,
                        top: -48,
                        backgroundColor: "rgba(255,255,255,0.16)",
                      }}
                    />
                    <View
                      style={{
                        position: "absolute",
                        width: 84,
                        height: 84,
                        borderRadius: 42,
                        left: -28,
                        bottom: -42,
                        backgroundColor: t.accentWarm,
                        opacity: 0.3,
                      }}
                    />
                    <View
                      style={{
                        width: 48,
                        height: 48,
                        borderRadius: 18,
                        alignItems: "center",
                        justifyContent: "center",
                        backgroundColor: "rgba(255,255,255,0.14)",
                      }}
                    >
                      <Ionicons name="book-outline" size={25} color={t.accentWarm} />
                    </View>
                    <BText
                      variant="caption"
                      color="#FFFFFF"
                      style={{ letterSpacing: 1.1, textTransform: "uppercase" }}
                    >
                      Scripture story
                    </BText>
                  </View>
                )}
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
              <CardHeader>
                <CardTitle
                  style={{
                    color: t.cardTitle,
                    fontSize: 16,
                    lineHeight: 20,
                    fontWeight: "600",
                  }}
                >
                  {item.title}
                </CardTitle>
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
                <CardDescription style={{ color: t.inkSoft }}>
                  {item.summary}
                </CardDescription>
              </CardContent>
            </Card>
          </View>
          )
        )}
      />
    </Screen>
  );
}

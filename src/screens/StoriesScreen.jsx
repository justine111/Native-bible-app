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

export default function StoriesScreen({ navigation }) {
  const t = useTheme();
  const [testament, setTestament] = useState("OT");
  const [filter, setFilter] = useState("");

  const stories = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return storiesByTestament(testament).filter(
      (s) =>
        !q ||
        s.title.toLowerCase().includes(q) ||
        s.summary.toLowerCase().includes(q),
    );
  }, [testament, filter]);

  return (
    <Screen>
      <FlatList
        data={stories}
        numColumns={2}
        keyExtractor={(s) => s.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: space.lg, gap: space.md }}
        columnWrapperStyle={{ gap: space.md }}
        ListHeaderComponent={
          <View style={{ gap: space.md, marginBottom: space.sm }}>
            <BText variant="display">Stories</BText>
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
          <View style={{ width: "48%", minWidth: 0, paddingVertical: 0.2 }}>
            <Card
              accessibilityRole="button"
              onPress={() => navigation.navigate("Story", { id: item.id })}
              size="compact"
              style={{
                backgroundColor: t.accentSoft,
                borderWidth: 0,
                paddingTop: 0,
                paddingBottom: space.md,
                gap: space.sm,
                shadowColor: t.accent,
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: t.mode === "dark" ? 0.22 : 0.14,
                shadowRadius: 8,
                elevation: 5,
                ...(Platform.OS === "web"
                  ? { backgroundImage: t.cardGradient }
                  : { experimental_backgroundImage: t.cardGradient }),
              }}
            >
              <View style={{ position: "relative" }}>
                <Image
                  source={{ uri: getStoryVideoThumbnail(item.id) }}
                  resizeMode="cover"
                  style={{
                    width: "100%",
                    aspectRatio: 1.7,
                    borderTopLeftRadius: 15,
                    borderTopRightRadius: 15,
                    backgroundColor: t.surfaceAlt,
                  }}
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
        )}
      />
    </Screen>
  );
}

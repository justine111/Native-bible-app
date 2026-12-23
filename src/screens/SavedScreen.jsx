import React, { useCallback, useState } from "react";
import { FlatList, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import {
  BText,
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  EmptyState,
  IconButton,
  Screen,
  Tabs,
  TabsList,
  TabsTrigger,
  fonts,
  highlightFill,
  space,
  useTheme,
} from "../beui";
import NoteEditorSheet from "../components/NoteEditorSheet";
import { formatRef } from "../data/books";
import {
  listBookmarks,
  listHighlights,
  listNotes,
  toggleBookmark,
} from "../db/queries";
import { useSettings } from "../store/settings";

export default function SavedScreen({ navigation }) {
  const t = useTheme();
  const version = useSettings((s) => s.version);
  const [tab, setTab] = useState("notes");
  const [notes, setNotes] = useState([]);
  const [bookmarks, setBookmarks] = useState([]);
  const [highlights, setHighlights] = useState([]);
  const [editing, setEditing] = useState(null);

  const load = useCallback(async () => {
    const [n, b, h] = await Promise.all([
      listNotes(),
      listBookmarks(version),
      listHighlights(version),
    ]);
    setNotes(n);
    setBookmarks(b);
    setHighlights(h);
  }, [version]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const open = (book, chapter, verse) =>
    navigation.navigate("Tabs", {
      screen: "Bible",
      params: { book, chapter, verse },
    });

  let data = notes;
  if (tab === "bookmarks") data = bookmarks;
  if (tab === "highlights") data = highlights;

  const empty = {
    notes: [
      "create-outline",
      "No notes yet",
      "Tap any verse and choose Add note, or start a journal entry.",
    ],
    bookmarks: [
      "bookmark-outline",
      "No bookmarks yet",
      "Tap a verse and choose Bookmark to keep your place.",
    ],
    highlights: [
      "color-wand-outline",
      "No highlights yet",
      "Tap a verse and pick a color.",
    ],
  }[tab];

  const renderItem = ({ item }) => {
    if (tab === "notes") {
      const linked = item.book && item.chapter;
      return (
        <Card
          accessibilityRole="button"
          onPress={() => setEditing(item)}
          size="compact"
        >
          <CardHeader>
            <CardTitle>
              {item.title ||
                (linked
                  ? formatRef(item.book, item.chapter, item.verse)
                  : "Untitled note")}
            </CardTitle>
          </CardHeader>
          {item.body ? (
            <CardContent>
              <CardDescription numberOfLines={3}>
                {item.body}
              </CardDescription>
            </CardContent>
          ) : null}
          {linked ? (
            <CardFooter>
              <Button
                small
                variant="ghost"
                icon="arrow-forward"
                label={`Open ${formatRef(item.book, item.chapter, item.verse)}`}
                onPress={(event) => {
                  event.stopPropagation();
                  open(item.book, item.chapter, item.verse);
                }}
                style={{ paddingHorizontal: 0 }}
              />
            </CardFooter>
          ) : null}
        </Card>
      );
    }
    const isHighlight = tab === "highlights";
    return (
      <Card
        size="compact"
        variant={isHighlight ? "muted" : "outlined"}
        accessibilityRole="button"
        onPress={() => open(item.book, item.chapter, item.verse)}
        style={
          isHighlight
            ? { backgroundColor: highlightFill(item.color, t.mode), gap: space.xs, paddingVertical: space.md }
            : { gap: space.xs, paddingVertical: space.md }
        }
      >
        <CardHeader>
          <CardTitle>
            {formatRef(item.book, item.chapter, item.verse)}
          </CardTitle>
          {!isHighlight ? (
            <CardAction>
              <IconButton
                icon="bookmark"
                label="Remove bookmark"
                color={t.accent}
                size={18}
                onPress={async (event) => {
                  event.stopPropagation();
                  await toggleBookmark(item.book, item.chapter, item.verse);
                  load();
                }}
              />
            </CardAction>
          ) : null}
        </CardHeader>
        {item.text ? (
          <CardContent>
            <BText
              style={{
                fontFamily: fonts.scripture,
                fontSize: 15,
                lineHeight: 23,
              }}
              numberOfLines={4}
            >
              {item.text}
            </BText>
          </CardContent>
        ) : null}
      </Card>
    );
  };

  return (
    <Screen>
      <FlatList
        data={data}
        keyExtractor={(item, i) =>
          `${tab}:${item.id ?? `${item.book}:${item.chapter}:${item.verse}`}:${i}`
        }
        contentContainerStyle={{ padding: space.lg, gap: space.md }}
        ListHeaderComponent={
          <View style={{ gap: space.md, marginBottom: space.sm }}>
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <BText variant="display" style={{ flex: 1 }}>
                Saved
              </BText>
              {tab === "notes" ? (
                <Button
                  small
                  icon="add"
                  label="New note"
                  onPress={() => setEditing({})}
                />
              ) : null}
            </View>
            <Tabs
              value={tab}
              onValueChange={setTab}
              variant="segment"
            >
              <TabsList className="w-full" stretch>
                <TabsTrigger value="notes">Notes</TabsTrigger>
                <TabsTrigger value="bookmarks">Bookmarks</TabsTrigger>
                <TabsTrigger value="highlights">Highlights</TabsTrigger>
              </TabsList>
            </Tabs>
          </View>
        }
        ListEmptyComponent={
          <EmptyState icon={empty[0]} title={empty[1]} body={empty[2]} />
        }
        renderItem={renderItem}
      />
      <NoteEditorSheet
        visible={!!editing}
        note={editing}
        onClose={() => setEditing(null)}
        onSaved={() => {
          setEditing(null);
          load();
        }}
      />
    </Screen>
  );
}

import React, { useCallback, useEffect, useState } from "react";
import { Alert, FlatList, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import {
  BText,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  EmptyState,
  Field,
  Screen,
  Sheet,
  Tabs,
  TabsList,
  TabsTrigger,
  fonts,
  highlightFill,
  radius,
  space,
  useTheme,
} from "../beui";
import { Button, IconButton } from "../components/vui";
import NoteEditorSheet from "../components/NoteEditorSheet";
import { formatRef } from "../data/books";
import {
  listBookmarks,
  listHighlights,
  listNotes,
  toggleBookmark,
} from "../db/queries";
import { useSettings } from "../store/settings";
import { useVigilStore } from "../store/vigil";

export default function SavedScreen({ navigation, route }) {
  const t = useTheme();
  const version = useSettings((s) => s.version);
  const prayers = useVigilStore((s) => s.prayers);
  const addPrayer = useVigilStore((s) => s.addPrayer);
  const togglePrayerAnswered = useVigilStore((s) => s.togglePrayerAnswered);
  const deletePrayer = useVigilStore((s) => s.deletePrayer);

  const [tab, setTab] = useState(route.params?.tab || "prayers");
  const [notes, setNotes] = useState([]);
  const [bookmarks, setBookmarks] = useState([]);
  const [highlights, setHighlights] = useState([]);
  const [editing, setEditing] = useState(null);
  const [prayerSheet, setPrayerSheet] = useState(false);
  const [prayerTitle, setPrayerTitle] = useState("");
  const [prayerBody, setPrayerBody] = useState("");

  useEffect(() => {
    if (route.params?.tab) setTab(route.params.tab);
  }, [route.params?.tab]);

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
  if (tab === "prayers") data = prayers;
  if (tab === "bookmarks") data = bookmarks;
  if (tab === "highlights") data = highlights;

  const empty = {
    prayers: [
      "heart-outline",
      "No prayers yet",
      "Record a prayer request and mark it answered in sage when God moves.",
    ],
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
    if (tab === "prayers") {
      const answered = !!item.answered;
      return (
        <Card
          size="compact"
          variant={answered ? "muted" : "outlined"}
          style={
            answered
              ? {
                  borderWidth: 1,
                  borderColor: t.secondary,
                }
              : undefined
          }
        >
          <CardHeader>
            <View style={{ flex: 1, gap: 4 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: space.xs }}>
                {answered ? (
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 4,
                      paddingHorizontal: 8,
                      paddingVertical: 2,
                      borderRadius: radius.pill,
                      backgroundColor: t.mode === "dark" ? "rgba(159,209,182,0.16)" : "rgba(64,129,106,0.14)",
                    }}
                  >
                    <Ionicons name="checkmark-circle" size={13} color={t.secondary} />
                    <BText variant="caption" color={t.secondary} style={{ fontFamily: fonts.uiSemibold, fontSize: 11 }}>
                      Answered
                    </BText>
                  </View>
                ) : null}
              </View>
              <CardTitle>{item.title}</CardTitle>
            </View>
            <CardAction>
              <IconButton
                icon={answered ? "checkmark-circle" : "checkmark-circle-outline"}
                label={answered ? "Mark active" : "Mark answered"}
                color={answered ? t.secondary : t.inkSoft}
                size={20}
                onPress={() => togglePrayerAnswered(item.id)}
              />
            </CardAction>
          </CardHeader>
          {item.body ? (
            <CardContent>
              <CardDescription style={answered ? { color: t.ink } : undefined}>
                {item.body}
              </CardDescription>
            </CardContent>
          ) : null}
          <CardFooter style={{ justifyContent: "space-between" }}>
            <Button
              small
              variant="ghost"
              icon={answered ? "refresh-outline" : "checkmark-outline"}
              label={answered ? "Reopen prayer" : "Mark answered"}
              onPress={() => togglePrayerAnswered(item.id)}
              style={{ paddingHorizontal: 0 }}
            />
            <IconButton
              icon="trash-outline"
              label="Delete prayer"
              color={t.inkSoft}
              size={17}
              onPress={() =>
                Alert.alert("Delete prayer?", "This removes it from your prayer journal.", [
                  { text: "Cancel", style: "cancel" },
                  { text: "Delete", style: "destructive", onPress: () => deletePrayer(item.id) },
                ])
              }
            />
          </CardFooter>
        </Card>
      );
    }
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
              ) : tab === "prayers" ? (
                <Button
                  small
                  icon="add"
                  label="New prayer"
                  onPress={() => setPrayerSheet(true)}
                />
              ) : null}
            </View>
            <Tabs
              value={tab}
              onValueChange={setTab}
              variant="segment"
            >
              <TabsList className="w-full" stretch>
                <TabsTrigger value="prayers">Prayers</TabsTrigger>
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
      <Sheet
        visible={prayerSheet}
        onClose={() => setPrayerSheet(false)}
        title="New prayer"
      >
        <View style={{ gap: space.md }}>
          <Field
            placeholder="Prayer title (e.g. Wisdom for today)"
            value={prayerTitle}
            onChangeText={setPrayerTitle}
          />
          <Field
            placeholder="Write your prayer or request…"
            value={prayerBody}
            onChangeText={setPrayerBody}
            multiline
          />
          <Button
            icon="heart-outline"
            label="Save prayer"
            disabled={!prayerTitle.trim() && !prayerBody.trim()}
            onPress={() => {
              addPrayer(prayerTitle, prayerBody);
              setPrayerTitle("");
              setPrayerBody("");
              setPrayerSheet(false);
            }}
          />
        </View>
      </Sheet>
    </Screen>
  );
}

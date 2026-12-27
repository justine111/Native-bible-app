import React, { useCallback, useEffect, useMemo, useState } from "react";
import { FlatList, Pressable, View } from "react-native";
import Ionicons from "../beui/Icon";
import { useFocusEffect } from "@react-navigation/native";
import {
  BText,
  Button,
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  Field,
  IconButton,
  Screen,
  Tabs,
  TabsList,
  TabsTrigger,
  fonts,
  highlightFill,
  radius,
  space,
  useTheme,
} from "../beui";
import { NoteCard, PrayerCard } from "../components/SavedCards";
import { formatRef } from "../data/books";
import {
  getVerseText,
  listBookmarks,
  listHighlights,
  listNotes,
  toggleBookmark,
} from "../db/queries";
import { isOnlineVersion } from "../services/onlineBible";
import { useSettings } from "../store/settings";
import { useVigilStore } from "../store/vigil";
import { estimateNoteHeight, parseNoteBody, parseTags } from "../utils/noteText";

// Two columns, each new note goes into the shorter one.
function NotesGrid({ notes, onOpen }) {
  const columns = [[], []];
  const heights = [0, 0];
  notes.forEach((note) => {
    const c = heights[0] <= heights[1] ? 0 : 1;
    columns[c].push(note);
    heights[c] += estimateNoteHeight(note) + space.sm;
  });
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-start", gap: space.sm }}>
      {columns.map((column, index) => (
        <View key={index} style={{ flex: 1, gap: space.sm }}>
          {column.map((note) => (
            <NoteCard key={note.id} note={note} onPress={() => onOpen(note)} />
          ))}
        </View>
      ))}
    </View>
  );
}

function SectionLabel({ children }) {
  return (
    <BText variant="label" soft style={{ marginTop: space.xs, marginBottom: space.xs, textTransform: "uppercase", letterSpacing: 1 }}>
      {children}
    </BText>
  );
}

export default function SavedScreen({ navigation, route }) {
  const t = useTheme();
  const version = useSettings((s) => s.version);
  const prayers = useVigilStore((s) => s.prayers);
  const markPrayed = useVigilStore((s) => s.markPrayed);

  const [tab, setTab] = useState(route.params?.tab || "prayers");
  const [notes, setNotes] = useState([]);
  const [bookmarks, setBookmarks] = useState([]);
  const [highlights, setHighlights] = useState([]);
  const [query, setQuery] = useState("");
  const [activeTag, setActiveTag] = useState(null);

  useEffect(() => {
    if (route.params?.tab) setTab(route.params.tab);
  }, [route.params?.tab]);

  const load = useCallback(async () => {
    const [n, b, h] = await Promise.all([listNotes(), listBookmarks(version), listHighlights(version)]);
    const hydrate = async (items) =>
      Promise.all(
        items.map(async (item) => ({
          ...item,
          text: item.text || (await getVerseText(version, item.book, item.chapter, item.verse)),
        }))
      );
    const [bookmarks, highlights] = isOnlineVersion(version)
      ? await Promise.all([hydrate(b), hydrate(h)])
      : [b, h];
    setNotes(n);
    setBookmarks(bookmarks);
    setHighlights(highlights);
  }, [version]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const open = (book, chapter, verse) =>
    navigation.navigate("Tabs", { screen: "Bible", params: { book, chapter, verse } });

  const allTags = useMemo(() => [...new Set(notes.flatMap((n) => parseTags(n.tags)))].sort(), [notes]);
  const q = query.trim().toLowerCase();

  const visibleNotes = useMemo(
    () =>
      notes.filter((n) => {
        if (activeTag && !parseTags(n.tags).includes(activeTag)) return false;
        if (!q) return true;
        const { text, todos } = parseNoteBody(n.body);
        return [n.title, text, todos.map((x) => x.text).join(" "), n.tags].join(" ").toLowerCase().includes(q);
      }),
    [notes, q, activeTag]
  );
  const pinned = visibleNotes.filter((n) => n.pinned);
  const others = visibleNotes.filter((n) => !n.pinned);

  const visiblePrayers = useMemo(
    () => prayers.filter((p) => !q || `${p.title} ${p.body}`.toLowerCase().includes(q)),
    [prayers, q]
  );
  const activePrayers = visiblePrayers.filter((p) => !p.answered);
  const answeredPrayers = visiblePrayers.filter((p) => p.answered);

  const empty = {
    prayers: ["heart-outline", "No prayers yet", "Write a prayer, set a reminder, and mark it answered when God moves."],
    notes: ["create-outline", "No notes yet", "Tap New to write one, or tap any verse and choose Note."],
    bookmarks: ["bookmark-outline", "No bookmarks yet", "Tap a verse and choose Bookmark to keep your place."],
    highlights: ["color-wand-outline", "No highlights yet", "Tap a verse and pick a color."],
  }[tab];

  const renderVerseItem = (item) => {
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
          <CardTitle>{formatRef(item.book, item.chapter, item.verse)}</CardTitle>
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
            <BText style={{ fontFamily: fonts.scripture, fontSize: 15, lineHeight: 23 }} numberOfLines={4}>
              {item.text}
            </BText>
          </CardContent>
        ) : null}
      </Card>
    );
  };

  let data;
  let renderItem;
  if (tab === "notes") {
    data = visibleNotes.length ? [{ key: "notes-grid" }] : [];
    renderItem = () => (
      <View style={{ gap: space.sm }}>
        {pinned.length ? (
          <>
            <SectionLabel>Pinned</SectionLabel>
            <NotesGrid notes={pinned} onOpen={(n) => navigation.navigate("NoteEditor", { id: n.id })} />
            {others.length ? <SectionLabel>Notes</SectionLabel> : null}
          </>
        ) : null}
        {others.length ? <NotesGrid notes={others} onOpen={(n) => navigation.navigate("NoteEditor", { id: n.id })} /> : null}
      </View>
    );
  } else if (tab === "prayers") {
    data = visiblePrayers.length ? [{ key: "prayers" }] : [];
    renderItem = () => (
      <View style={{ gap: space.sm }}>
        {activePrayers.length ? <SectionLabel>Praying ({activePrayers.length})</SectionLabel> : null}
        {activePrayers.map((p) => (
          <PrayerCard
            key={p.id}
            prayer={p}
            onPress={() => navigation.navigate("PrayerEditor", { id: p.id })}
            onPray={() => markPrayed(p.id)}
          />
        ))}
        {answeredPrayers.length ? <SectionLabel>Answered ({answeredPrayers.length})</SectionLabel> : null}
        {answeredPrayers.map((p) => (
          <PrayerCard key={p.id} prayer={p} onPress={() => navigation.navigate("PrayerEditor", { id: p.id })} />
        ))}
      </View>
    );
  } else {
    data = tab === "bookmarks" ? bookmarks : highlights;
    renderItem = ({ item }) => renderVerseItem(item);
  }

  const showSearch = tab === "notes" || tab === "prayers";
  const showFab = showSearch;

  return (
    <Screen>
      <FlatList
        data={data}
        keyExtractor={(item, i) => `${tab}:${item.key ?? item.id ?? `${item.book}:${item.chapter}:${item.verse}`}:${i}`}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: space.lg, paddingBottom: 110, gap: space.md }}
        ListHeaderComponent={
          <View style={{ gap: space.md, marginBottom: space.sm }}>
            <BText variant="display">Saved</BText>
            <Tabs value={tab} onValueChange={setTab} variant="segment">
              <TabsList className="w-full" stretch>
                <TabsTrigger value="prayers">Prayers</TabsTrigger>
                <TabsTrigger value="notes">Notes</TabsTrigger>
                <TabsTrigger value="bookmarks">Bookmarks</TabsTrigger>
                <TabsTrigger value="highlights">Highlights</TabsTrigger>
              </TabsList>
            </Tabs>
            {showSearch ? (
              <View
                style={{
                  minHeight: 48,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: space.sm,
                  paddingHorizontal: space.md,
                  borderWidth: 1,
                  borderColor: t.line,
                  borderRadius: 24,
                  backgroundColor: t.surface,
                }}
              >
                <Ionicons name="search" size={18} color={t.inkSoft} />
                <Field
                  accessibilityLabel={tab === "notes" ? "Search notes" : "Search prayers"}
                  placeholder={tab === "notes" ? "Search notes" : "Search prayers"}
                  value={query}
                  onChangeText={setQuery}
                  autoCorrect={false}
                  style={{ flex: 1, borderWidth: 0, backgroundColor: "transparent", minHeight: 44, paddingHorizontal: 0 }}
                />
                {query ? <IconButton icon="close" label="Clear search" size={18} onPress={() => setQuery("")} /> : null}
              </View>
            ) : null}
            {tab === "notes" && allTags.length ? (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.xs }}>
                {[null, ...allTags].map((tag) => {
                  const selected = activeTag === tag;
                  return (
                    <Pressable
                      key={tag || "all"}
                      onPress={() => setActiveTag(tag)}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      style={{
                        height: 34,
                        paddingHorizontal: 14,
                        borderRadius: radius.pill,
                        justifyContent: "center",
                        borderWidth: 1,
                        borderColor: selected ? t.accent : t.line,
                        backgroundColor: selected ? t.accentSoft : "transparent",
                      }}
                    >
                      <BText variant="label" color={selected ? t.accent : t.ink}>
                        {tag ? `#${tag}` : "All"}
                      </BText>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          q || activeTag ? (
            <EmptyState icon="search" title="Nothing found" body="Try a different word or tag." />
          ) : (
            <EmptyState icon={empty[0]} title={empty[1]} body={empty[2]} />
          )
        }
        renderItem={renderItem}
      />
      {showFab ? (
        <View pointerEvents="box-none" style={{ position: "absolute", right: space.lg, bottom: space.lg }}>
          <Button
            icon="add"
            label={tab === "notes" ? "New note" : "New prayer"}
            onPress={() => navigation.navigate(tab === "notes" ? "NoteEditor" : "PrayerEditor")}
            style={{
              height: 56,
              borderRadius: 28,
              paddingHorizontal: 22,
              shadowColor: "#000",
              shadowOpacity: 0.25,
              shadowRadius: 12,
              shadowOffset: { width: 0, height: 6 },
              elevation: 6,
            }}
          />
        </View>
      ) : null}
    </Screen>
  );
}

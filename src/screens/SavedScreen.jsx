import React, { useCallback, useEffect, useMemo, useState } from "react";
import { FlatList, Pressable, TextInput, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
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
import { useReducedMotionPreference } from "../hooks/use-reduced-motion";
import { formatRef } from "../data/books";
import {
  hydrateVerseText,
  listBookmarks,
  listHighlights,
  listNotes,
  toggleBookmark,
} from "../db/queries";
import { useSettings } from "../store/settings";
import { useVigilStore } from "../store/vigil";
import { estimateNoteHeight, htmlToPlainText, parseNoteBody, parseTags } from "../utils/noteText";

// Two columns, each new note goes into the shorter one. The first few cards fade in one after another.
function NotesGrid({ notes, onOpen, reduced }) {
  const columns = [[], []];
  const heights = [0, 0];
  notes.forEach((note, order) => {
    const c = heights[0] <= heights[1] ? 0 : 1;
    columns[c].push({ note, order });
    heights[c] += estimateNoteHeight(note) + space.sm;
  });
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-start", gap: space.sm }}>
      {columns.map((column, index) => (
        <View key={index} style={{ flex: 1, gap: space.sm }}>
          {column.map(({ note, order }) => (
            <Animated.View
              key={note.id}
              entering={reduced ? undefined : FadeInDown.duration(260).delay(Math.min(order, 8) * 40)}
            >
              <NoteCard note={note} onPress={() => onOpen(note)} />
            </Animated.View>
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
  const reduced = useReducedMotionPreference();
  const version = useSettings((s) => s.version);
  const prayers = useVigilStore((s) => s.prayers);
  const markPrayed = useVigilStore((s) => s.markPrayed);

  const [tab, setTab] = useState(route.params?.tab || "prayers");
  const [notes, setNotes] = useState([]);
  const [bookmarks, setBookmarks] = useState([]);
  const [highlights, setHighlights] = useState([]);
  const [query, setQuery] = useState("");
  const [activeTag, setActiveTag] = useState(null);
  const [loadError, setLoadError] = useState(null);

  useEffect(() => {
    if (route.params?.tab) setTab(route.params.tab);
  }, [route.params?.tab]);

  const load = useCallback(async () => {
    try {
      const [n, b, h] = await Promise.all([
        listNotes(),
        listBookmarks(version),
        listHighlights(version),
      ]);
      const [bookmarks, highlights] = await Promise.all([
        hydrateVerseText(version, b),
        hydrateVerseText(version, h),
      ]);
      setNotes(n);
      setBookmarks(bookmarks);
      setHighlights(highlights);
      setLoadError(null);
    } catch (error) {
      setLoadError(error);
    }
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
        return [n.title, htmlToPlainText(text), todos.map((x) => x.text).join(" "), n.tags].join(" ").toLowerCase().includes(q);
      }),
    [notes, q, activeTag]
  );
  const pinned = visibleNotes.filter((n) => n.pinned);
  const others = visibleNotes.filter((n) => !n.pinned);

  const visiblePrayers = useMemo(
    () => prayers.filter((p) => !q || `${p.title} ${htmlToPlainText(p.body)}`.toLowerCase().includes(q)),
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
            <NotesGrid notes={pinned} reduced={reduced} onOpen={(n) => navigation.navigate("NoteEditor", { id: n.id })} />
            {others.length ? <SectionLabel>Notes</SectionLabel> : null}
          </>
        ) : null}
        {others.length ? <NotesGrid notes={others} reduced={reduced} onOpen={(n) => navigation.navigate("NoteEditor", { id: n.id })} /> : null}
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
            {loadError ? (
              <BText variant="caption" color={t.danger}>
                Could not load saved passages: {String(loadError.message || loadError)}
              </BText>
            ) : null}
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
                  minHeight: 46,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: space.sm,
                  paddingLeft: space.md,
                  paddingRight: space.xs,
                  borderRadius: 12,
                  backgroundColor: t.surfaceAlt,
                }}
              >
                <Ionicons name="search" size={18} color={t.inkSoft} />
                <TextInput
                  accessibilityLabel={tab === "notes" ? "Search notes" : "Search prayers"}
                  placeholder={tab === "notes" ? "Search notes" : "Search prayers"}
                  placeholderTextColor={t.inkSoft}
                  value={query}
                  onChangeText={setQuery}
                  autoCorrect={false}
                  returnKeyType="search"
                  style={{ flex: 1, minHeight: 44, color: t.ink, fontFamily: fonts.ui, fontSize: 15 }}
                />
                {query ? <IconButton icon="close" label="Clear search" size={18} onPress={() => setQuery("")} /> : null}
              </View>
            ) : null}
            {tab === "notes" && allTags.length ? (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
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
                        backgroundColor: selected ? t.ink : t.surfaceAlt,
                      }}
                    >
                      <BText variant="label" color={selected ? t.surface : t.ink} style={{ fontSize: 13 }}>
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
        <Pressable
          onPress={() => navigation.navigate(tab === "notes" ? "NoteEditor" : "PrayerEditor")}
          accessibilityRole="button"
          accessibilityLabel={tab === "notes" ? "New note" : "New prayer"}
          style={({ pressed }) => ({
            position: "absolute",
            right: space.lg,
            bottom: space.lg,
            width: 56,
            height: 56,
            borderRadius: 18,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: t.accent,
            opacity: pressed ? 0.88 : 1,
            transform: [{ scale: pressed ? 0.96 : 1 }],
            shadowColor: t.accent,
            shadowOpacity: 0.35,
            shadowRadius: 14,
            shadowOffset: { width: 0, height: 8 },
            elevation: 6,
          })}
        >
          <Ionicons name="add" size={26} color={t.onAccent} strokeWidth={2} />
        </Pressable>
      ) : null}
    </Screen>
  );
}
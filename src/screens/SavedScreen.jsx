import React, { useCallback, useEffect, useMemo, useState } from "react";
import { FlatList, Pressable, TextInput, View } from "react-native";
import Animated, { FadeInDown, LinearTransition } from "react-native-reanimated";
import Ionicons from "../beui/Icon";
import { useFocusEffect } from "@react-navigation/native";
import {
  BText,
  Card,
  CardAction,
  CardContent,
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
import { htmlToPlainText, parseNoteBody, parseTags } from "../utils/noteText";

function SectionLabel({ children }) {
  return (
    <BText
      variant="label"
      soft
      style={{ marginTop: space.xs, marginBottom: 2, textTransform: "uppercase", letterSpacing: 1 }}
    >
      {children}
    </BText>
  );
}

function AnimatedRow({ children, index, reduced }) {
  return (
    <Animated.View
      entering={reduced ? undefined : FadeInDown.duration(240).delay(Math.min(index, 8) * 35)}
      layout={reduced ? undefined : LinearTransition.springify().damping(22).stiffness(260)}
    >
      {children}
    </Animated.View>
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
      const [hydratedBookmarks, hydratedHighlights] = await Promise.all([
        hydrateVerseText(version, b),
        hydrateVerseText(version, h),
      ]);
      setNotes(n);
      setBookmarks(hydratedBookmarks);
      setHighlights(hydratedHighlights);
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
        return [n.title, htmlToPlainText(text), todos.map((x) => x.text).join(" "), n.tags]
          .join(" ")
          .toLowerCase()
          .includes(q);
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

  const rows = useMemo(() => {
    if (tab === "notes") {
      const list = [];
      if (pinned.length) {
        list.push({ type: "section", key: "sec-pinned", label: `Pinned (${pinned.length})` });
        pinned.forEach((n, i) => list.push({ type: "note", key: `note-${n.id}`, note: n, index: i }));
      }
      if (others.length) {
        list.push({ type: "section", key: "sec-notes", label: `Notes (${others.length})` });
        others.forEach((n, i) => list.push({ type: "note", key: `note-${n.id}`, note: n, index: pinned.length + i }));
      }
      return list;
    }
    if (tab === "prayers") {
      const list = [];
      if (activePrayers.length) {
        list.push({ type: "section", key: "sec-active", label: `Praying (${activePrayers.length})` });
        activePrayers.forEach((p, i) => list.push({ type: "prayer", key: `prayer-${p.id}`, prayer: p, index: i }));
      }
      if (answeredPrayers.length) {
        list.push({ type: "section", key: "sec-answered", label: `Answered (${answeredPrayers.length})` });
        answeredPrayers.forEach((p, i) =>
          list.push({ type: "prayer", key: `prayer-${p.id}`, prayer: p, index: activePrayers.length + i })
        );
      }
      return list;
    }
    const items = tab === "bookmarks" ? bookmarks : highlights;
    return items.map((item, i) => ({
      type: "verse",
      key: `${tab}-${item.book}:${item.chapter}:${item.verse}`,
      item,
      index: i,
    }));
  }, [tab, pinned, others, activePrayers, answeredPrayers, bookmarks, highlights]);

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
            <BText style={{ fontFamily: fonts.scripture, fontSize: 15, lineHeight: 23 }} numberOfLines={3}>
              {item.text}
            </BText>
          </CardContent>
        ) : null}
      </Card>
    );
  };

  const showSearch = tab === "notes" || tab === "prayers";
  const showFab = showSearch;

  return (
    <Screen>
      <FlatList
        data={rows}
        keyExtractor={(row) => `${tab}:${row.key}`}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: space.lg, paddingBottom: 110, gap: space.sm }}
        ListHeaderComponent={
          <View style={{ gap: space.md, marginBottom: space.xs }}>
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
        renderItem={({ item: row }) => {
          if (row.type === "section") return <SectionLabel>{row.label}</SectionLabel>;
          if (row.type === "note") {
            return (
              <AnimatedRow index={row.index} reduced={reduced}>
                <NoteCard
                  note={row.note}
                  compact
                  reduced={reduced}
                  onPress={() => navigation.navigate("NoteEditor", { id: row.note.id })}
                />
              </AnimatedRow>
            );
          }
          if (row.type === "prayer") {
            return (
              <AnimatedRow index={row.index} reduced={reduced}>
                <PrayerCard
                  prayer={row.prayer}
                  compact
                  reduced={reduced}
                  onPress={() => navigation.navigate("PrayerEditor", { id: row.prayer.id })}
                  onPray={() => markPrayed(row.prayer.id)}
                />
              </AnimatedRow>
            );
          }
          return <AnimatedRow index={row.index} reduced={reduced}>{renderVerseItem(row.item)}</AnimatedRow>;
        }}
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
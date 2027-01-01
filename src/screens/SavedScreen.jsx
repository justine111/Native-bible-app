import React, { useCallback, useEffect, useMemo, useState } from "react";
import { FlatList, Pressable, TextInput, View } from "react-native";
import Animated, { FadeInDown, LinearTransition } from "react-native-reanimated";
import { useFocusEffect } from "@react-navigation/native";
import Ionicons from "../beui/Icon";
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
import { hydrateVerseText, listBookmarks, listHighlights, listNotes, toggleBookmark } from "../db/queries";
import { useSettings } from "../store/settings";
import { useVigilStore } from "../store/vigil";
import { htmlToPlainText, parseNoteBody, parseTags } from "../utils/noteText";

const EMPTY_STATES = {
  prayers: ["heart-outline", "No prayers yet", "Add a prayer request, set a reminder, and track answered moments."],
  notes: ["create-outline", "No notes yet", "Tap + to write a note, or save one from any Bible verse."],
  bookmarks: ["bookmark-outline", "No bookmarks yet", "Bookmark a verse while reading to return here quickly."],
  highlights: ["color-wand-outline", "No highlights yet", "Highlight verses in the reader to collect them here."],
};

function SectionLabel({ children }) {
  return (
    <BText variant="label" soft style={{ marginTop: space.xs, textTransform: "uppercase", letterSpacing: 1 }}>
      {children}
    </BText>
  );
}

function AnimatedRow({ children, index, reduced }) {
  return (
    <Animated.View
      entering={reduced ? undefined : FadeInDown.duration(220).delay(Math.min(index, 8) * 30)}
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
      const [n, b, h] = await Promise.all([listNotes(), listBookmarks(version), listHighlights(version)]);
      const [hydratedB, hydratedH] = await Promise.all([
        hydrateVerseText(version, b),
        hydrateVerseText(version, h),
      ]);
      setNotes(n);
      setBookmarks(hydratedB);
      setHighlights(hydratedH);
      setLoadError(null);
    } catch (error) {
      setLoadError(error);
    }
  }, [version]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const openPassage = (book, chapter, verse) =>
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

  const visiblePrayers = useMemo(
    () => prayers.filter((p) => !q || `${p.title} ${htmlToPlainText(p.body)}`.toLowerCase().includes(q)),
    [prayers, q]
  );

  const rows = useMemo(() => {
    if (tab === "notes") {
      const pinned = visibleNotes.filter((n) => n.pinned);
      const others = visibleNotes.filter((n) => !n.pinned);
      return [
        ...(pinned.length ? [{ type: "section", key: "sec-pinned", label: `Pinned (${pinned.length})` }, ...pinned.map((note, i) => ({ type: "note", key: `n-${note.id}`, note, index: i }))] : []),
        ...(others.length ? [{ type: "section", key: "sec-notes", label: `Notes (${others.length})` }, ...others.map((note, i) => ({ type: "note", key: `n-${note.id}`, note, index: pinned.length + i }))] : []),
      ];
    }
    if (tab === "prayers") {
      const active = visiblePrayers.filter((p) => !p.answered);
      const answered = visiblePrayers.filter((p) => p.answered);
      return [
        ...(active.length ? [{ type: "section", key: "sec-active", label: `Praying (${active.length})` }, ...active.map((prayer, i) => ({ type: "prayer", key: `p-${prayer.id}`, prayer, index: i }))] : []),
        ...(answered.length ? [{ type: "section", key: "sec-ans", label: `Answered (${answered.length})` }, ...answered.map((prayer, i) => ({ type: "prayer", key: `p-${prayer.id}`, prayer, index: active.length + i }))] : []),
      ];
    }
    const items = tab === "bookmarks" ? bookmarks : highlights;
    return items.map((item, i) => ({ type: "verse", key: `${tab}-${item.book}:${item.chapter}:${item.verse}`, item, index: i }));
  }, [tab, visibleNotes, visiblePrayers, bookmarks, highlights]);

  const showSearch = tab === "notes" || tab === "prayers";
  const empty = EMPTY_STATES[tab];

  return (
    <Screen>
      <FlatList
        data={rows}
        keyExtractor={(row) => `${tab}:${row.key}`}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: space.lg, paddingBottom: 112, gap: space.sm }}
        ListHeaderComponent={
          <View style={{ gap: space.md, marginBottom: space.xs }}>
            <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" }}>
              <BText variant="display">Saved</BText>
              <BText variant="caption" soft>
                {prayers.length} prayers · {notes.length} notes
              </BText>
            </View>
            {loadError ? (
              <BText variant="caption" color={t.danger}>
                Could not load saved items: {String(loadError.message || loadError)}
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
                  borderRadius: radius.md,
                  backgroundColor: t.surfaceAlt,
                }}
              >
                <Ionicons name="search" size={18} color={t.inkSoft} />
                <TextInput
                  placeholder={tab === "notes" ? "Search notes" : "Search prayers"}
                  placeholderTextColor={t.inkSoft}
                  value={query}
                  onChangeText={setQuery}
                  autoCorrect={false}
                  style={{ flex: 1, minHeight: 44, color: t.ink, fontFamily: fonts.ui, fontSize: 15 }}
                />
                {query ? <IconButton icon="close" label="Clear" size={18} onPress={() => setQuery("")} /> : null}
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
                      style={{
                        height: 32,
                        paddingHorizontal: 12,
                        borderRadius: radius.pill,
                        justifyContent: "center",
                        backgroundColor: selected ? t.ink : t.surfaceAlt,
                      }}
                    >
                      <BText variant="label" color={selected ? t.surface : t.ink} style={{ fontSize: 12.5 }}>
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
          <EmptyState
            icon={q || activeTag ? "search" : empty[0]}
            title={q || activeTag ? "Nothing found" : empty[1]}
            body={q || activeTag ? "Try another word or tag." : empty[2]}
          />
        }
        renderItem={({ item: row }) => {
          if (row.type === "section") return <SectionLabel>{row.label}</SectionLabel>;
          if (row.type === "note") {
            return (
              <AnimatedRow index={row.index} reduced={reduced}>
                <NoteCard note={row.note} compact reduced={reduced} onPress={() => navigation.navigate("NoteEditor", { id: row.note.id })} />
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
          const isHighlight = tab === "highlights";
          return (
            <AnimatedRow index={row.index} reduced={reduced}>
              <Card
                size="compact"
                variant={isHighlight ? "muted" : "outlined"}
                onPress={() => openPassage(row.item.book, row.item.chapter, row.item.verse)}
                style={isHighlight ? { backgroundColor: highlightFill(row.item.color, t.mode), gap: space.xs } : { gap: space.xs }}
              >
                <CardHeader>
                  <CardTitle>{formatRef(row.item.book, row.item.chapter, row.item.verse)}</CardTitle>
                  {!isHighlight ? (
                    <CardAction>
                      <IconButton
                        icon="bookmark"
                        label="Remove bookmark"
                        color={t.accent}
                        size={18}
                        onPress={async (e) => {
                          e.stopPropagation();
                          await toggleBookmark(row.item.book, row.item.chapter, row.item.verse);
                          load();
                        }}
                      />
                    </CardAction>
                  ) : null}
                </CardHeader>
                {row.item.text ? (
                  <CardContent>
                    <BText style={{ fontFamily: fonts.scripture, fontSize: 15, lineHeight: 23 }} numberOfLines={3}>
                      {row.item.text}
                    </BText>
                  </CardContent>
                ) : null}
              </Card>
            </AnimatedRow>
          );
        }}
      />

      {showSearch ? (
        <Pressable
          onPress={() => navigation.navigate(tab === "notes" ? "NoteEditor" : "PrayerEditor")}
          style={({ pressed }) => ({
            position: "absolute",
            right: space.lg,
            bottom: space.lg,
            width: 56,
            height: 56,
            borderRadius: radius.lg,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: t.accent,
            opacity: pressed ? 0.88 : 1,
            elevation: 6,
          })}
        >
          <Ionicons name="add" size={26} color={t.onAccent} />
        </Pressable>
      ) : null}
    </Screen>
  );
}
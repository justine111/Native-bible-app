// components/VerseHelperSheet.jsx
import React, { useEffect, useState } from "react";
import { FlatList, Pressable, View } from "react-native";
import { BText, Button, Field, Sheet, space, useTheme } from "../beui";
import { formatRef } from "../data/books";
import { getVerseText, searchVerses } from "../db/queries";
import { parseReference } from "../utils/reference";
import { isOnlineVersion } from "../services/onlineBible";

export default function VerseHelperSheet({ visible, version, onClose, onSelectVerse }) {
  const t = useTheme();
  const [mode, setMode] = useState("ref"); // "ref" | "search"
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!visible || mode !== "search") return undefined;
    const trimmed = query.trim();
    if (isOnlineVersion(version)) {
      setResults([]);
      setLoading(false);
      setError("Keyword search is unavailable for this online version. Use Reference mode instead.");
      return undefined;
    }
    if (trimmed.length < 2) {
      setResults([]);
      setLoading(false);
      return undefined;
    }
    let alive = true;
    setResults([]);
    setError("");
    setLoading(true);
    const timer = setTimeout(() => {
      searchVerses(version, trimmed, "all", 20)
        .then((rows) => {
          if (!alive) return;
          setResults(rows || []);
          setLoading(false);
        })
        .catch(() => {
          if (!alive) return;
          setError("Could not search verses. Please try again.");
          setLoading(false);
        });
    }, 180);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [visible, mode, query, version]);

  const applyRef = async () => {
    const parsed = parseReference(query);
    if (!parsed) {
      setError("Try John 3:16 or Psalm 23:1.");
      return;
    }
    const verse = { book: parsed.book, chapter: parsed.chapter, verse: parsed.verse || 1 };
    try {
      const text = await getVerseText(version, verse.book, verse.chapter, verse.verse);
      setError("");
      onSelectVerse({ ...verse, text });
      onClose();
    } catch {
      setError("Could not load that verse. Please try again.");
    }
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="Verse helper">
      <View style={{ flexDirection: "row", gap: space.sm, marginBottom: space.md }}>
        <Button small variant={mode === "ref" ? "solid" : "soft"} label="Reference" onPress={() => setMode("ref")} />
        <Button small variant={mode === "search" ? "solid" : "soft"} label="Keyword search" onPress={() => setMode("search")} />
      </View>

      <Field
        placeholder={mode === "ref" ? "Philippians 4:6" : "Search peace, grace, shepherd..."}
        value={query}
        onChangeText={(v) => {
          setQuery(v);
          setError("");
        }}
        autoCapitalize="none"
        autoCorrect={false}
        onSubmitEditing={mode === "ref" ? applyRef : undefined}
      />

      {error ? <BText variant="caption" color={t.danger} style={{ marginTop: space.xs }}>{error}</BText> : null}

      {mode === "ref" ? (
        <Button label="Use verse" onPress={applyRef} style={{ marginTop: space.md }} />
      ) : (
        <>
          {loading ? <BText variant="caption" soft style={{ marginTop: space.md }}>Searching verses…</BText> : null}
          {!loading && !error && query.trim().length >= 2 && results.length === 0 ? (
            <BText variant="caption" soft style={{ marginTop: space.md }}>No verses found.</BText>
          ) : null}
          <FlatList
            data={results}
            keyExtractor={(item, i) => `${item.book}-${item.chapter}-${item.verse}-${i}`}
            style={{ maxHeight: 280, marginTop: space.md }}
            renderItem={({ item }) => (
              <Pressable
                onPress={() => {
                  onSelectVerse(item);
                  onClose();
                }}
                style={{ paddingVertical: space.sm, borderBottomWidth: 1, borderBottomColor: t.line, gap: 2 }}
              >
                <BText variant="label" color={t.accent}>{formatRef(item.book, item.chapter, item.verse)}</BText>
                <BText numberOfLines={2} variant="caption" style={{ color: t.ink }}>{item.text}</BText>
              </Pressable>
            )}
          />
        </>
      )}
    </Sheet>
  );
}
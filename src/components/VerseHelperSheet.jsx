// components/VerseHelperSheet.jsx
import React, { useEffect, useState } from "react";
import { FlatList, Pressable, View } from "react-native";
import { BText, Button, Field, Sheet, space, useTheme } from "../beui";
import { formatRef } from "../data/books";
import { getVerseText, searchVerses } from "../db/queries";
import { parseReference } from "../utils/reference";
import { hasOfflineDownload, isOnlineVersion } from "../services/onlineBible";

export default function VerseHelperSheet({ visible, version, onClose, onSelectVerse }) {
  const t = useTheme();
  const [mode, setMode] = useState("ref"); // "ref" | "search"
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [referencePreview, setReferencePreview] = useState(null);
  const [referenceLoading, setReferenceLoading] = useState(false);

  useEffect(() => {
    const parsed = parseReference(query);
    if (!visible || mode !== "ref" || !parsed?.verse) {
      setReferencePreview(null);
      setReferenceLoading(false);
      return undefined;
    }

    let alive = true;
    setReferencePreview(null);
    setReferenceLoading(true);
    setError("");
    const timer = setTimeout(async () => {
      try {
        const text = await getVerseText(version, parsed.book, parsed.chapter, parsed.verse);
        if (alive) setReferencePreview({ ...parsed, text });
      } catch {
        if (alive) setError("Could not load that verse. Please try again.");
      } finally {
        if (alive) setReferenceLoading(false);
      }
    }, 220);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [visible, mode, query, version]);

  useEffect(() => {
    if (!visible || mode !== "search") return undefined;
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setLoading(false);
      return undefined;
    }
    let alive = true;
    setResults([]);
    setError("");
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const canSearch = !isOnlineVersion(version) || await hasOfflineDownload(version);
        if (!canSearch) {
          if (alive) {
            setResults([]);
            setLoading(false);
            setError("Keyword search needs this version downloaded for offline use. Use Reference mode instead.");
          }
          return;
        }
        const rows = await searchVerses(version, trimmed, "all", 20);
        if (alive) {
          setResults(rows || []);
          setLoading(false);
        }
      } catch {
        if (alive) {
          setResults([]);
          setLoading(false);
          setError("Could not search verses. Please try again.");
        }
      }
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
    if (
      referencePreview &&
      referencePreview.book === verse.book &&
      referencePreview.chapter === verse.chapter &&
      referencePreview.verse === verse.verse
    ) {
      onSelectVerse({ ...verse, text: referencePreview.text });
      onClose();
      return;
    }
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
        placeholder={mode === "ref" ? "Matthew 3:1" : "Search peace, grace, shepherd..."}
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
        <>
          {referenceLoading ? (
            <BText variant="caption" soft style={{ marginTop: space.md }}>
              Finding passage…
            </BText>
          ) : null}
          {referencePreview ? (
            <Pressable
              onPress={() => {
                onSelectVerse(referencePreview);
                onClose();
              }}
              style={{
                marginTop: space.md,
                padding: space.md,
                borderRadius: space.md,
                backgroundColor: t.surfaceAlt,
                gap: space.xs,
              }}
            >
              <BText variant="label" color={t.accent}>
                {formatRef(referencePreview.book, referencePreview.chapter, referencePreview.verse)}
              </BText>
              <BText numberOfLines={3} variant="caption">
                {referencePreview.text}
              </BText>
            </Pressable>
          ) : null}
          <Button
            label={referencePreview ? `Use ${formatRef(referencePreview.book, referencePreview.chapter, referencePreview.verse)}` : "Use verse"}
            onPress={applyRef}
            disabled={referenceLoading}
            style={{ marginTop: space.md }}
          />
        </>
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
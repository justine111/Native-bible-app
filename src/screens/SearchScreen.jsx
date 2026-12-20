import React, { useEffect, useMemo, useState } from 'react';
import { FlatList, Text, View } from 'react-native';
import { BText, Chip, EmptyState, Field, Screen, Surface, fonts, space, useTheme } from '../beui';
import { formatRef } from '../data/books';
import { searchVerses } from '../db/queries';
import { useVersionLoader } from '../hooks/useVersionLoader';
import { useSettings } from '../store/settings';
import { parseReference } from '../utils/reference';

const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function Highlighted({ text, query }) {
  const t = useTheme();
  const parts = useMemo(() => text.split(new RegExp(`(${escapeRegExp(query.trim())})`, 'gi')), [text, query]);
  const q = query.trim().toLowerCase();
  return (
    <Text style={{ color: t.ink, fontFamily: fonts.scripture, fontSize: 15, lineHeight: 23 }}>
      {parts.map((p, i) =>
        p.toLowerCase() === q ? (
          <Text key={i} style={{ fontFamily: fonts.scriptureBold, color: t.accent }}>
            {p}
          </Text>
        ) : (
          p
        )
      )}
    </Text>
  );
}

export default function SearchScreen({ navigation }) {
  const version = useSettings((s) => s.version);
  const loader = useVersionLoader(version);
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState('all');
  const [results, setResults] = useState([]);
  const [busy, setBusy] = useState(false);

  const jump = parseReference(query);
  const trimmed = query.trim();

  useEffect(() => {
    if (!loader.ready || trimmed.length < 3) {
      setResults([]);
      setBusy(false);
      return undefined;
    }
    setBusy(true);
    let alive = true;
    const h = setTimeout(async () => {
      const rows = await searchVerses(version, trimmed, scope);
      if (alive) {
        setResults(rows);
        setBusy(false);
      }
    }, 250);
    return () => {
      alive = false;
      clearTimeout(h);
    };
  }, [trimmed, scope, version, loader.ready]);

  const open = (book, chapter, verse) =>
    navigation.navigate('Tabs', { screen: 'Read', params: { book, chapter, verse } });

  return (
    <Screen>
      <FlatList
        data={results}
        keyExtractor={(r) => `${r.book}:${r.chapter}:${r.verse}`}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: space.lg, gap: space.md }}
        ListHeaderComponent={
          <View style={{ gap: space.md }}>
            <BText variant="display">Search</BText>
            <Field
              placeholder="A word, a phrase, or a reference like John 3:16"
              value={query}
              onChangeText={setQuery}
              autoCorrect={false}
              autoCapitalize="none"
              returnKeyType="search"
            />
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              {[
                ['all', 'Whole Bible'],
                ['OT', 'Old Testament'],
                ['NT', 'New Testament'],
              ].map(([value, label]) => (
                <Chip key={value} label={label} selected={scope === value} onPress={() => setScope(value)} />
              ))}
            </View>
            {jump ? (
              <Surface onPress={() => open(jump.book, jump.chapter, jump.verse)}>
                <BText variant="label">Go to {formatRef(jump.book, jump.chapter, jump.verse)}</BText>
              </Surface>
            ) : null}
            {results.length >= 150 ? (
              <BText variant="caption" soft>
                Showing the first 150 matches. Add a word to narrow it down.
              </BText>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          trimmed.length < 3 ? (
            <EmptyState icon="search" title="Search all 66 books" body="Type at least 3 letters." />
          ) : busy ? null : (
            <EmptyState icon="search" title="No verses found" body={`Nothing matches \u201C${trimmed}\u201D in this version.`} />
          )
        }
        renderItem={({ item }) => (
          <Surface onPress={() => open(item.book, item.chapter, item.verse)} style={{ gap: 6 }}>
            <BText variant="label" accent>
              {formatRef(item.book, item.chapter, item.verse)}
            </BText>
            <Highlighted text={item.text} query={trimmed} />
          </Surface>
        )}
      />
    </Screen>
  );
}

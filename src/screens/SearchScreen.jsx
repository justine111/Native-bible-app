import React, { useEffect, useMemo, useState } from 'react';
import { FlatList, Text, View } from 'react-native';
import {
  BText,
  Card,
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
  space,
  useTheme,
} from '../beui';
import { formatRef } from '../data/books';
import { searchVerses } from '../db/queries';
import { useVersionLoader } from '../hooks/useVersionLoader';
import { useVersions } from '../hooks/useVersions';
import { isOnlineVersion } from '../services/onlineBible';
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

export default function SearchScreen({ navigation, route }) {
  const selectedVersion = useSettings((s) => s.version);
  const version = route.params?.version || selectedVersion;
  const { versions } = useVersions();
  const loader = useVersionLoader(version);
  const [query, setQuery] = useState(route.params?.query || '');
  const [scope, setScope] = useState('all');
  const [results, setResults] = useState([]);
  const [busy, setBusy] = useState(false);
  const onlineVersion = isOnlineVersion(version) &&
    !versions.find((item) => item.id === version)?.offlineAvailable;

  const jump = parseReference(query);
  const trimmed = query.trim();

  useEffect(() => {
    if (route.params?.query) setQuery(route.params.query);
  }, [route.params?.query]);

  useEffect(() => {
    if (onlineVersion || !loader.ready || trimmed.length < 3) {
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
  }, [trimmed, scope, version, loader.ready, onlineVersion]);

  const open = (book, chapter, verse) =>
    navigation.navigate('Tabs', { screen: 'Bible', params: { book, chapter, verse } });

  return (
    <Screen>
      <FlatList
        data={results}
        keyExtractor={(r) => `${r.book}:${r.chapter}:${r.verse}`}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: space.lg, gap: space.md }}
        ListHeaderComponent={
          <View style={{ gap: space.md }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
              <IconButton
                icon="chevron-back"
                label="Back"
                onPress={() => navigation.goBack()}
                style={{ marginLeft: -8 }}
              />
              <BText variant="display">Search</BText>
            </View>
            <Field
              placeholder="A word, a phrase, or a reference like John 3:16"
              value={query}
              onChangeText={setQuery}
              autoCorrect={false}
              autoCapitalize="none"
              returnKeyType="search"
            />
            <Tabs value={scope} onValueChange={setScope} variant="segment">
              <TabsList className="w-full">
                <TabsTrigger value="all">Whole Bible</TabsTrigger>
                <TabsTrigger value="OT">Old Testament</TabsTrigger>
                <TabsTrigger value="NT">New Testament</TabsTrigger>
              </TabsList>
            </Tabs>
            {jump ? (
              <Card
                accessibilityRole="button"
                onPress={() => open(jump.book, jump.chapter, jump.verse)}
                size="compact"
                variant="muted"
              >
                <CardHeader>
                  <CardTitle>
                    Go to {formatRef(jump.book, jump.chapter, jump.verse)}
                  </CardTitle>
                </CardHeader>
              </Card>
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
          ) : onlineVersion ? (
            <EmptyState
              icon="search"
              title="Text search is unavailable"
              body="Online Bible chapters are loaded over the internet. You can still enter a Bible reference above."
            />
          ) : busy ? null : (
            <EmptyState icon="search" title="No verses found" body={`Nothing matches \u201C${trimmed}\u201D in this version.`} />
          )
        }
        renderItem={({ item }) => (
          <Card
            accessibilityRole="button"
            onPress={() => open(item.book, item.chapter, item.verse)}
            size="compact"
          >
            <CardHeader>
              <CardTitle className="text-primary">
                {formatRef(item.book, item.chapter, item.verse)}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Highlighted text={item.text} query={trimmed} />
            </CardContent>
          </Card>
        )}
      />
    </Screen>
  );
}

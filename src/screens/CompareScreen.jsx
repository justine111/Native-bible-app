import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import Ionicons from "../beui/Icon";
import {
  BText,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  IconButton,
  Screen,
  Tabs,
  TabsList,
  TabsTrigger,
  fonts,
  space,
  useTheme,
} from '../beui';
import { getBook } from '../data/books';
import { getChapterVerses } from '../db/queries';
import { ensureVersion } from '../db/seed';
import { useVersions } from '../hooks/useVersions';
import { useSettings } from '../store/settings';

function changedWords(source, comparison) {
  const left = source.match(/\S+/g) || [];
  const right = comparison.match(/\S+/g) || [];
  const rows = Array.from({ length: left.length + 1 }, () => new Uint16Array(right.length + 1));
  for (let i = left.length - 1; i >= 0; i -= 1) {
    for (let j = right.length - 1; j >= 0; j -= 1) {
      rows[i][j] = left[i] === right[j]
        ? rows[i + 1][j + 1] + 1
        : Math.max(rows[i + 1][j], rows[i][j + 1]);
    }
  }
  const common = new Set();
  let i = 0;
  let j = 0;
  while (i < left.length && j < right.length) {
    if (left[i] === right[j]) {
      common.add(i);
      i += 1;
      j += 1;
    } else if (rows[i + 1][j] >= rows[i][j + 1]) {
      i += 1;
    } else {
      j += 1;
    }
  }
  let index = 0;
  return source.split(/(\s+)/).map((part) => {
    if (!part.trim()) return { text: part, changed: false };
    const changed = !common.has(index);
    index += 1;
    return { text: part, changed };
  });
}

function DiffText({ text, comparison }) {
  const t = useTheme();
  const words = useMemo(() => changedWords(text, comparison), [text, comparison]);
  return (
    <Text style={{ color: t.ink, fontFamily: fonts.scripture, fontSize: 14, lineHeight: 22 }}>
      {words.map((word, index) => (
        <Text
          key={`${index}:${word.text}`}
          style={word.changed ? { backgroundColor: t.accentSoft, color: t.accent } : undefined}
        >
          {word.text}
        </Text>
      ))}
    </Text>
  );
}

export default function CompareScreen({ navigation, route }) {
  const t = useTheme();
  const selectedVersion = useSettings((state) => state.version);
  const { versions } = useVersions();
  const localVersions = versions.filter(
    (version) => version.source !== 'online' &&
      (version.source !== 'downloaded' || version.offlineAvailable)
  );
  const book = route.params?.book || 43;
  const chapter = route.params?.chapter || 1;
  const requestedPrimary = route.params?.primaryVersion || selectedVersion;
  const primaryId = localVersions.some((version) => version.id === requestedPrimary)
    ? requestedPrimary
    : localVersions[0]?.id;
  const [secondaryId, setSecondaryId] = useState('');
  const [rows, setRows] = useState([]);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const alternative = localVersions.find((version) => version.id !== primaryId);
    if (!localVersions.some((version) => version.id === secondaryId && version.id !== primaryId)) {
      setSecondaryId(alternative?.id || '');
    }
  }, [localVersions, primaryId, secondaryId]);

  const primary = localVersions.find((version) => version.id === primaryId);
  const secondary = localVersions.find((version) => version.id === secondaryId);

  useEffect(() => {
    let active = true;
    if (!primary || !secondary) {
      setRows([]);
      setLoading(false);
      return undefined;
    }
    setLoading(true);
    setError(null);
    Promise.all([ensureVersion(primary.id), ensureVersion(secondary.id)])
      .then(() => Promise.all([
        getChapterVerses(primary.id, book, chapter),
        getChapterVerses(secondary.id, book, chapter),
      ]))
      .then(([left, right]) => {
        if (!active) return;
        const rightByVerse = new Map(right.map((verse) => [verse.verse, verse.text]));
        const leftByVerse = new Map(left.map((verse) => [verse.verse, verse.text]));
        const numbers = [...new Set([...leftByVerse.keys(), ...rightByVerse.keys()])].sort((a, b) => a - b);
        setRows(numbers.map((verse) => ({
          verse,
          left: leftByVerse.get(verse) || '',
          right: rightByVerse.get(verse) || '',
        })));
      })
      .catch((cause) => {
        if (active) setError(cause);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [primary?.id, secondary?.id, book, chapter]);

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.sm }}>
        <IconButton icon="chevron-back" label="Back" onPress={() => navigation.goBack()} />
        <BText variant="heading" style={{ flex: 1 }}>Compare versions</BText>
      </View>
      <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.md }}>
        <BText variant="caption" soft>{getBook(book).name}, chapter {chapter}</BText>
        <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
          {localVersions.filter((version) => version.id !== primaryId).map((version) => (
            <Button
              key={version.id}
              small
              variant={version.id === secondaryId ? 'solid' : 'soft'}
              label={version.abbr}
              onPress={() => setSecondaryId(version.id)}
            />
          ))}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <Ionicons name="information-circle-outline" size={18} color={t.inkSoft} />
          <BText variant="caption" soft>Highlighted words differ from {primary?.abbr || 'the first version'}.</BText>
        </View>
        {primary?.attribution || secondary?.attribution ? (
          <BText variant="caption" soft>
            {[primary?.attribution, secondary?.attribution].filter(Boolean).join(' · ')}
          </BText>
        ) : null}
        {!localVersions.length || !secondary ? (
          <Card variant="muted">
            <CardHeader><CardTitle>Add another offline version</CardTitle></CardHeader>
            <CardContent><BText variant="caption" soft>Choose a bundled or imported version in Settings to compare it here.</BText></CardContent>
          </Card>
        ) : loading ? (
          <BText variant="body" soft>Loading both versions…</BText>
        ) : error ? (
          <BText variant="body" color={t.danger}>{String(error.message || error)}</BText>
        ) : rows.map((row) => (
          <Card key={row.verse} size="compact">
            <CardHeader>
              <CardTitle>{row.verse}</CardTitle>
            </CardHeader>
            <CardContent style={{ flexDirection: 'row', gap: space.sm }}>
              <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
                <BText variant="caption" color={t.accent}>{primary.abbr}</BText>
                {row.left ? <DiffText text={row.left} comparison={row.right} /> : <BText variant="caption" soft>Verse omitted</BText>}
              </View>
              <View style={{ width: 1, backgroundColor: t.line }} />
              <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
                <BText variant="caption" color={t.accent}>{secondary.abbr}</BText>
                {row.right ? <DiffText text={row.right} comparison={row.left} /> : <BText variant="caption" soft>Verse omitted</BText>}
              </View>
            </CardContent>
          </Card>
        ))}
      </ScrollView>
    </Screen>
  );
}

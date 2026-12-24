import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, StatusBar, View } from 'react-native';
import { useKeepAwake } from 'expo-keep-awake';
import {
  BText,
  Screen,
  fonts,
  space,
  useTheme,
} from '../beui';
import { Button, IconButton } from '../components/vui';
import { formatRef } from '../data/books';
import { getChapterVerses, getTranslationAttribution } from '../db/queries';
import { getYouVersionChapter } from '../services/youversion';
import { useSettings } from '../store/settings';

export default function ProjectorScreen({ navigation, route }) {
  useKeepAwake('bible-projector');
  const t = useTheme();
  const selectedVersion = useSettings((state) => state.version);
  const version = route.params?.version || selectedVersion;
  const versionAbbr = route.params?.versionAbbr || version.toUpperCase();
  const book = route.params?.book || 43;
  const chapter = route.params?.chapter || 1;
  const requestedVerse = route.params?.verse || null;
  const [verses, setVerses] = useState([]);
  const [attribution, setAttribution] = useState(null);
  const [activeVerse, setActiveVerse] = useState(requestedVerse);
  const [error, setError] = useState(null);
  const isRemote = version.startsWith('yv:');

  useEffect(() => {
    let active = true;
    const load = isRemote
      ? getYouVersionChapter(version.slice(3), book, chapter)
      : Promise.all([
        getChapterVerses(version, book, chapter),
        getTranslationAttribution(version),
      ]).then(([rows, copyright]) => ({ verses: rows, attribution: copyright }));
    load.then(({ verses: rows, attribution: copyright }) => {
      if (active) {
        setVerses(rows);
        setAttribution(copyright);
        setActiveVerse((current) => rows.some((item) => item.verse === current) ? current : rows[0]?.verse || null);
      }
    }).catch((cause) => {
      if (active) setError(cause);
    });
    return () => {
      active = false;
    };
  }, [version, book, chapter, isRemote]);

  const currentIndex = useMemo(
    () => verses.findIndex((item) => item.verse === activeVerse),
    [verses, activeVerse]
  );
  const current = verses[currentIndex];
  const move = (delta) => {
    const next = Math.max(0, Math.min(verses.length - 1, currentIndex + delta));
    if (verses[next]) setActiveVerse(verses[next].verse);
  };

  return (
    <Screen style={{ backgroundColor: '#050A16' }}>
      <StatusBar hidden />
      <View style={{ position: 'absolute', top: space.md, left: space.md, right: space.md, zIndex: 1, flexDirection: 'row', alignItems: 'center' }}>
        <IconButton icon="close" label="Exit projector" color="#FFFFFF" onPress={() => navigation.goBack()} />
        <BText variant="caption" color="#FFFFFF" style={{ flex: 1, textAlign: 'center' }}>
          Phone screen mirroring can display this view on a projector.
        </BText>
      </View>
      <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: space.xl, gap: space.lg }}>
        {error ? (
          <BText variant="body" color="#FFFFFF" style={{ textAlign: 'center' }}>
            Could not load passage: {String(error.message || error)}
          </BText>
        ) : current ? (
          <>
            <BText variant="label" color={t.accent} style={{ textAlign: 'center' }}>
              {formatRef(book, chapter, current.verse)}
            </BText>
            <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}>
              <BText
                style={{
                  color: '#FFFFFF',
                  fontFamily: fonts.scripture,
                  fontSize: 38,
                  lineHeight: 58,
                  textAlign: 'center',
                }}
              >
                {current.text}
              </BText>
            </ScrollView>
            <BText variant="caption" color="#B5BDCA" style={{ textAlign: 'center' }}>
              {versionAbbr} · {currentIndex + 1} / {verses.length}
            </BText>
            {attribution ? (
              <BText variant="caption" color="#B5BDCA" style={{ textAlign: 'center' }}>
                {attribution}
              </BText>
            ) : null}
          </>
        ) : (
          <BText variant="body" color="#FFFFFF" style={{ textAlign: 'center' }}>Loading passage…</BText>
        )}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: space.md, padding: space.lg }}>
        <Button variant="soft" label="Previous" disabled={currentIndex <= 0} onPress={() => move(-1)} />
        <Button variant="soft" label="Next" disabled={currentIndex < 0 || currentIndex >= verses.length - 1} onPress={() => move(1)} />
      </View>
    </Screen>
  );
}

import React, { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import {
  BText,
  Button,
  IconButton,
  ProgressBar,
  Screen,
  fonts,
  space,
  useTheme,
} from '../beui';
import NarrationBar from '../components/NarrationBar';
import StoryVideo from '../components/StoryVideo';
import { formatRef } from '../data/books';
import { getStory } from '../data/stories';
import { getChapterVerses } from '../db/queries';
import { useNarration } from '../hooks/useNarration';
import { useVersionLoader } from '../hooks/useVersionLoader';
import { useSettings } from '../store/settings';

export default function StoryScreen({ navigation, route }) {
  const t = useTheme();
  const story = getStory(route.params.id);
  const version = useSettings((s) => s.version);
  const fontScale = useSettings((s) => s.fontScale);
  const speechRate = useSettings((s) => s.speechRate);
  const voiceId = useSettings((s) => s.voiceId);
  const loader = useVersionLoader(version);
  const [passage, setPassage] = useState([]);

  useEffect(() => {
    if (!loader.ready || !story) return undefined;
    let alive = true;
    getChapterVerses(version, story.book, story.chapter).then((rows) => {
      if (alive) setPassage(rows.filter((r) => r.verse >= story.verseStart && r.verse <= story.verseEnd));
    });
    return () => {
      alive = false;
    };
  }, [loader.ready, version, story]);

  const narration = useNarration({
    verses: passage,
    title: story ? story.title : '',
    rate: speechRate,
    voiceId,
  });

  if (!story) return null;
  const ref = formatRef(story.book, story.chapter, story.verseStart, story.verseEnd);
  const size = 18 * fontScale;

  const toggle = () => {
    if (narration.status === 'playing') narration.pause();
    else narration.play();
  };

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.sm }}>
        <IconButton icon="chevron-back" label="Back" onPress={() => navigation.goBack()} />
      </View>
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingTop: space.sm, gap: space.lg }}>
        <StoryVideo story={story} />

        <View style={{ gap: 4 }}>
          <BText variant="display">{story.title}</BText>
          <BText variant="label" color={t.accent}>
            {ref}
          </BText>
          <BText variant="body" soft style={{ marginTop: 4 }}>
            {story.summary}
          </BText>
        </View>

        <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
          <Button
            icon={narration.status === 'playing' ? 'pause' : 'headset'}
            label={narration.status === 'playing' ? 'Pause' : narration.status === 'paused' ? 'Resume' : 'Listen to this story'}
            onPress={toggle}
            disabled={!passage.length}
          />
          <Button
            variant="soft"
            icon="book-outline"
            label="Read the chapter"
            onPress={() =>
              navigation.navigate('Tabs', {
                screen: 'Read',
                params: { book: story.book, chapter: story.chapter, verse: story.verseStart },
              })
            }
          />
        </View>

        {!loader.ready ? (
          <View style={{ gap: space.sm }}>
            <BText variant="caption" soft>
              Preparing your Bible version
            </BText>
            <ProgressBar value={loader.progress} />
          </View>
        ) : (
          <View style={{ gap: space.sm }}>
            {passage.map((v, i) => {
              const active = narration.status !== 'idle' && narration.index === i;
              return (
                <BText
                  key={v.verse}
                  style={{
                    fontFamily: fonts.scripture,
                    fontSize: size,
                    lineHeight: size * 1.62,
                    backgroundColor: active ? t.accentSoft : 'transparent',
                  }}
                >
                  <BText
                    style={{ fontFamily: fonts.scriptureBold, fontSize: size * 0.62, color: t.accent }}
                  >
                    {v.verse}
                    {'\u2002'}
                  </BText>
                  {v.text}
                </BText>
              );
            })}
          </View>
        )}
      </ScrollView>

      {narration.status !== 'idle' ? (
        <NarrationBar
          status={narration.status}
          index={narration.index}
          total={passage.length}
          title={story.title}
          onToggle={toggle}
          onPrev={() => narration.skip(-1)}
          onNext={() => narration.skip(1)}
          onStop={narration.stop}
        />
      ) : null}
    </Screen>
  );
}

import React, { useMemo, useState } from 'react';
import { FlatList, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BText, EmptyState, Field, Screen, Segmented, Surface, space, useTheme } from '../beui';
import { formatRef } from '../data/books';
import { STORY_VIDEOS, storiesByTestament } from '../data/stories';

export default function StoriesScreen({ navigation }) {
  const t = useTheme();
  const [testament, setTestament] = useState('OT');
  const [filter, setFilter] = useState('');

  const stories = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return storiesByTestament(testament).filter(
      (s) => !q || s.title.toLowerCase().includes(q) || s.summary.toLowerCase().includes(q)
    );
  }, [testament, filter]);

  return (
    <Screen>
      <FlatList
        data={stories}
        keyExtractor={(s) => s.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: space.lg, gap: space.md }}
        ListHeaderComponent={
          <View style={{ gap: space.md, marginBottom: space.sm }}>
            <BText variant="display">Stories</BText>
            <Segmented
              value={testament}
              onChange={setTestament}
              options={[
                { value: 'OT', label: 'Old Testament' },
                { value: 'NT', label: 'New Testament' },
              ]}
            />
            <Field placeholder="Find a story" value={filter} onChangeText={setFilter} autoCorrect={false} />
          </View>
        }
        ListEmptyComponent={<EmptyState icon="search" title="No stories match" body="Try a different word." />}
        renderItem={({ item }) => (
          <Surface onPress={() => navigation.navigate('Story', { id: item.id })} style={{ gap: 4 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
              <BText variant="heading" style={{ flex: 1 }}>
                {item.title}
              </BText>
              <Ionicons
                name={STORY_VIDEOS[item.id] ? 'play-circle' : 'play-circle-outline'}
                size={22}
                color={t.accent}
              />
            </View>
            <BText variant="caption" color={t.accent}>
              {formatRef(item.book, item.chapter, item.verseStart, item.verseEnd)}
            </BText>
            <BText variant="body" soft>
              {item.summary}
            </BText>
          </Surface>
        )}
      />
    </Screen>
  );
}

import React, { useMemo, useState } from 'react';
import { FlatList, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  BText,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Field,
  Screen,
  Tabs,
  TabsList,
  TabsTrigger,
  space,
  useTheme,
} from '../beui';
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
            <Tabs value={testament} onValueChange={setTestament} variant="segment">
              <TabsList className="w-full">
                <TabsTrigger value="OT">Old Testament</TabsTrigger>
                <TabsTrigger value="NT">New Testament</TabsTrigger>
              </TabsList>
            </Tabs>
            <Field placeholder="Find a story" value={filter} onChangeText={setFilter} autoCorrect={false} />
          </View>
        }
        ListEmptyComponent={<EmptyState icon="search" title="No stories match" body="Try a different word." />}
        renderItem={({ item }) => (
          <Card
            accessibilityRole="button"
            onPress={() => navigation.navigate('Story', { id: item.id })}
            size="compact"
          >
            <CardHeader>
              <CardTitle>
                {item.title}
              </CardTitle>
              <CardAction>
                <Ionicons
                  name={STORY_VIDEOS[item.id] ? 'play-circle' : 'play-circle-outline'}
                  size={22}
                  color={t.accent}
                />
              </CardAction>
            </CardHeader>
            <CardContent style={{ gap: space.xs }}>
              <BText variant="caption" color={t.accent}>
                {formatRef(item.book, item.chapter, item.verseStart, item.verseEnd)}
              </BText>
              <CardDescription>{item.summary}</CardDescription>
            </CardContent>
          </Card>
        )}
      />
    </Screen>
  );
}

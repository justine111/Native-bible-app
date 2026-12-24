import React from 'react';
import { ScrollView, View } from 'react-native';
import {
  BText,
  Screen,
  space,
} from '../beui';
import { Button, IconButton } from '../components/vui';
import StoryRegionMap from '../components/StoryRegionMap';
import { formatRef } from '../data/books';
import { getStory } from '../data/stories';
import { getStoryMapInfo } from '../data/storyMap';

export default function StoryMapScreen({ navigation, route }) {
  const story = getStory(route.params?.id);
  if (!story) return null;
  const mapInfo = getStoryMapInfo(story);
  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.sm }}>
        <IconButton icon="chevron-back" label="Back" onPress={() => navigation.goBack()} />
        <BText variant="heading" style={{ flex: 1 }}>Story map</BText>
      </View>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: space.lg, gap: space.lg }}>
        <BText variant="display">{story.title}</BText>
        <BText variant="label">{formatRef(story.book, story.chapter, story.verseStart, story.verseEnd)}</BText>
        <StoryRegionMap mapInfo={mapInfo} height={260} />
        <BText variant="body" soft>{mapInfo.label}</BText>
        <Button label="Open story" onPress={() => navigation.navigate('Story', { id: story.id })} />
      </ScrollView>
    </Screen>
  );
}

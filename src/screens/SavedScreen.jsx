import React, { useCallback, useState } from 'react';
import { FlatList, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import {
  BText,
  Button,
  EmptyState,
  IconButton,
  Screen,
  Segmented,
  Surface,
  fonts,
  highlightFill,
  space,
  useTheme,
} from '../beui';
import NoteEditorSheet from '../components/NoteEditorSheet';
import { formatRef } from '../data/books';
import { listBookmarks, listHighlights, listNotes, toggleBookmark } from '../db/queries';
import { useSettings } from '../store/settings';

export default function SavedScreen({ navigation }) {
  const t = useTheme();
  const version = useSettings((s) => s.version);
  const [tab, setTab] = useState('notes');
  const [notes, setNotes] = useState([]);
  const [bookmarks, setBookmarks] = useState([]);
  const [highlights, setHighlights] = useState([]);
  const [editing, setEditing] = useState(null);

  const load = useCallback(async () => {
    const [n, b, h] = await Promise.all([listNotes(), listBookmarks(version), listHighlights(version)]);
    setNotes(n);
    setBookmarks(b);
    setHighlights(h);
  }, [version]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const open = (book, chapter, verse) =>
    navigation.navigate('Tabs', { screen: 'Read', params: { book, chapter, verse } });

  let data = notes;
  if (tab === 'bookmarks') data = bookmarks;
  if (tab === 'highlights') data = highlights;

  const empty = {
    notes: ['create-outline', 'No notes yet', 'Tap any verse and choose Add note, or start a journal entry.'],
    bookmarks: ['bookmark-outline', 'No bookmarks yet', 'Tap a verse and choose Bookmark to keep your place.'],
    highlights: ['color-wand-outline', 'No highlights yet', 'Tap a verse and pick a color.'],
  }[tab];

  const renderItem = ({ item }) => {
    if (tab === 'notes') {
      const linked = item.book && item.chapter;
      return (
        <Surface onPress={() => setEditing(item)} style={{ gap: 4 }}>
          <BText variant="heading">{item.title || (linked ? formatRef(item.book, item.chapter, item.verse) : 'Untitled note')}</BText>
          {item.body ? (
            <BText variant="body" soft numberOfLines={3}>
              {item.body}
            </BText>
          ) : null}
          {linked ? (
            <View style={{ alignItems: 'flex-start', marginTop: 4 }}>
              <Button
                small
                variant="ghost"
                icon="arrow-forward"
                label={`Open ${formatRef(item.book, item.chapter, item.verse)}`}
                onPress={() => open(item.book, item.chapter, item.verse)}
                style={{ paddingHorizontal: 0 }}
              />
            </View>
          ) : null}
        </Surface>
      );
    }
    const isHighlight = tab === 'highlights';
    return (
      <Surface
        onPress={() => open(item.book, item.chapter, item.verse)}
        style={{
          gap: 6,
          backgroundColor: isHighlight ? highlightFill(item.color, t.mode) : t.surface,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <BText variant="label" accent={!isHighlight} style={{ flex: 1 }}>
            {formatRef(item.book, item.chapter, item.verse)}
          </BText>
          {!isHighlight ? (
            <IconButton
              icon="bookmark"
              label="Remove bookmark"
              color={t.accent}
              size={18}
              onPress={async () => {
                await toggleBookmark(item.book, item.chapter, item.verse);
                load();
              }}
            />
          ) : null}
        </View>
        {item.text ? (
          <BText style={{ fontFamily: fonts.scripture, fontSize: 15, lineHeight: 23 }} numberOfLines={4}>
            {item.text}
          </BText>
        ) : null}
      </Surface>
    );
  };

  return (
    <Screen>
      <FlatList
        data={data}
        keyExtractor={(item, i) => `${tab}:${item.id ?? `${item.book}:${item.chapter}:${item.verse}`}:${i}`}
        contentContainerStyle={{ padding: space.lg, gap: space.md }}
        ListHeaderComponent={
          <View style={{ gap: space.md, marginBottom: space.sm }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <BText variant="display" style={{ flex: 1 }}>
                Saved
              </BText>
              {tab === 'notes' ? (
                <Button small icon="add" label="New note" onPress={() => setEditing({})} />
              ) : null}
            </View>
            <Segmented
              value={tab}
              onChange={setTab}
              options={[
                { value: 'notes', label: 'Notes' },
                { value: 'bookmarks', label: 'Bookmarks' },
                { value: 'highlights', label: 'Highlights' },
              ]}
            />
          </View>
        }
        ListEmptyComponent={<EmptyState icon={empty[0]} title={empty[1]} body={empty[2]} />}
        renderItem={renderItem}
      />
      <NoteEditorSheet
        visible={!!editing}
        note={editing}
        onClose={() => setEditing(null)}
        onSaved={() => {
          setEditing(null);
          load();
        }}
      />
    </Screen>
  );
}

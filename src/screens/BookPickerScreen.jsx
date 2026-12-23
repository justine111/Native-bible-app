import React, { useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  BText,
  Button,
  IconButton,
  Row,
  Screen,
  Tabs,
  TabsList,
  TabsTrigger,
  radius,
  space,
  useTheme,
} from '../beui';
import { NT_BOOKS, OT_BOOKS } from '../data/books';
import { useSettings } from '../store/settings';

export default function BookPickerScreen({ navigation }) {
  const t = useTheme();
  const position = useSettings((s) => s.position);
  const setPosition = useSettings((s) => s.setPosition);
  const [testament, setTestament] = useState(position.book > 39 ? 'NT' : 'OT');
  const [picked, setPicked] = useState(null);

  const choose = (book, chapter) => {
    setPosition(book, chapter);
    navigation.goBack();
  };
  const listenToBook = () => {
    navigation.navigate('Tabs', {
      screen: 'Bible',
      params: {
        book: picked.id,
        chapter: 1,
        verse: 1,
        autoplay: true,
        playBook: true,
      },
    });
  };

  const header = (
    <View style={{ flexDirection: 'row', alignItems: 'center', padding: space.sm, paddingHorizontal: space.lg, gap: space.sm }}>
      <IconButton
        icon={picked ? 'chevron-back' : 'close'}
        label={picked ? 'Back to books' : 'Close'}
        onPress={() => (picked ? setPicked(null) : navigation.goBack())}
      />
      <BText variant="title" style={{ flex: 1 }}>
        {picked ? picked.name : 'Books'}
      </BText>
    </View>
  );

  if (picked) {
    const chapters = Array.from({ length: picked.chapters }, (_, i) => i + 1);
    return (
      <Screen>
        {header}
        <View style={{ paddingHorizontal: space.lg, paddingBottom: space.sm }}>
          <Button icon="headset" label="Listen to whole book" onPress={listenToBook} />
        </View>
        <FlatList
          key="chapters"
          data={chapters}
          numColumns={5}
          keyExtractor={(n) => String(n)}
          contentContainerStyle={{ padding: space.lg, gap: space.sm }}
          columnWrapperStyle={{ gap: space.sm }}
          renderItem={({ item }) => {
            const current = position.book === picked.id && position.chapter === item;
            return (
              <Pressable
                onPress={() => choose(picked.id, item)}
                accessibilityRole="button"
                accessibilityLabel={`${picked.name} chapter ${item}`}
                style={{
                  flex: 1,
                  maxWidth: '20%',
                  aspectRatio: 1,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: radius.md,
                  backgroundColor: current ? t.accent : t.surface,
                  borderWidth: 1,
                  borderColor: current ? t.accent : t.line,
                }}
              >
                <BText variant="heading" color={current ? t.onAccent : t.ink}>
                  {item}
                </BText>
              </Pressable>
            );
          }}
        />
      </Screen>
    );
  }

  const books = testament === 'OT' ? OT_BOOKS : NT_BOOKS;
  return (
    <Screen>
      {header}
      <View style={{ paddingHorizontal: space.lg, paddingBottom: space.sm }}>
        <Tabs value={testament} onValueChange={setTestament} variant="segment">
          <TabsList className="w-full" stretch>
            <TabsTrigger value="OT">Old Testament</TabsTrigger>
            <TabsTrigger value="NT">New Testament</TabsTrigger>
          </TabsList>
        </Tabs>
      </View>
      <FlatList
        key="books"
        data={books}
        keyExtractor={(b) => String(b.id)}
        renderItem={({ item }) => (
          <Row
            title={item.name}
            subtitle={`${item.chapters} chapters`}
            right={
              position.book === item.id ? (
                <Ionicons name="checkmark" size={20} color={t.accent} />
              ) : (
                <Ionicons name="chevron-forward" size={18} color={t.inkSoft} />
              )
            }
            onPress={() => setPicked(item)}
          />
        )}
      />
    </Screen>
  );
}

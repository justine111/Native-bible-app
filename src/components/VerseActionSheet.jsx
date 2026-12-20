import React, { useEffect, useState } from 'react';
import { Share, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { BText, Button, Chip, HIGHLIGHTS, Sheet, fonts, space, useTheme } from '../beui';
import { formatRef } from '../data/books';

export default function VerseActionSheet({
  target, // { book, chapter, verse, text } | null
  versionAbbr,
  highlight,
  bookmarked,
  onClose,
  onHighlight,
  onBookmark,
  onNote,
  onListen,
}) {
  const t = useTheme();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCopied(false);
  }, [target]);

  if (!target) return <Sheet visible={false} onClose={onClose} />;

  const ref = formatRef(target.book, target.chapter, target.verse);
  const quote = `\u201C${target.text}\u201D\n${ref} (${versionAbbr})`;

  const copy = async () => {
    await Clipboard.setStringAsync(quote);
    setCopied(true);
  };

  return (
    <Sheet visible onClose={onClose} title={ref}>
      <BText
        style={{ fontFamily: fonts.scripture, fontSize: 16, lineHeight: 25, marginBottom: space.lg }}
        numberOfLines={5}
      >
        {target.text}
      </BText>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginBottom: space.lg }}>
        {HIGHLIGHTS.map((h) => (
          <Chip
            key={h.id}
            dot={h.color}
            label={h.id[0].toUpperCase() + h.id.slice(1)}
            selected={highlight === h.id}
            onPress={() => onHighlight(highlight === h.id ? null : h.id)}
          />
        ))}
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        <Button small variant="soft" icon="headset" label="Listen from here" onPress={onListen} />
        <Button
          small
          variant="soft"
          icon={bookmarked ? 'bookmark' : 'bookmark-outline'}
          label={bookmarked ? 'Remove bookmark' : 'Bookmark'}
          onPress={onBookmark}
        />
        <Button small variant="soft" icon="create-outline" label="Add note" onPress={onNote} />
        <Button small variant="soft" icon="copy-outline" label={copied ? 'Copied' : 'Copy'} onPress={copy} />
        <Button
          small
          variant="soft"
          icon="share-outline"
          label="Share"
          onPress={() => Share.share({ message: quote })}
        />
      </View>
    </Sheet>
  );
}

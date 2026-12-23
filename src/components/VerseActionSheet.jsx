import React, { useEffect, useState } from 'react';
import { ScrollView, Share, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { BText, Button, Chip, HIGHLIGHTS, Sheet, fonts, space, useTheme } from '../beui';
import { formatRef } from '../data/books';

export default function VerseActionSheet({
  target, // { book, chapter, verse, text } | null
  versionAbbr,
  highlight,
  bookmarked,
  memorized,
  crossReferences = [],
  crossReferencesError,
  onClose,
  onHighlight,
  onBookmark,
  onMemorize,
  onNote,
  onListen,
  onCreateImage,
  onProject,
  onOpenCrossReference,
}) {
  const t = useTheme();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCopied(false);
  }, [target]);

  if (!target) return <Sheet visible={false} onClose={onClose} />;

  const ref = formatRef(target.book, target.chapter, target.verse);
  const quote = `\u201C${target.text}\u201D\n${ref} (${versionAbbr})`;
  const attributions = [...new Set(crossReferences.map((item) => item.attribution).filter(Boolean))];

  const copy = async () => {
    await Clipboard.setStringAsync(quote);
    setCopied(true);
  };

  return (
    <Sheet visible onClose={onClose} title={ref}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: space.sm }}>
        <BText
          style={{ fontFamily: fonts.scripture, fontSize: 16, lineHeight: 25, marginBottom: space.lg }}
          numberOfLines={5}
        >
          {target.text}
        </BText>

        {crossReferencesError ? (
          <BText variant="caption" color={t.danger} style={{ marginBottom: space.md }}>
            Could not load cross-references: {String(crossReferencesError.message || crossReferencesError)}
          </BText>
        ) : crossReferences.length ? (
          <View style={{ gap: space.xs, marginBottom: space.md }}>
            <BText variant="label">Cross-references</BText>
            {crossReferences.map((reference) => (
              <Button
                key={`${reference.book}:${reference.chapter}:${reference.verse}`}
                small
                variant="ghost"
                label={`${formatRef(reference.book, reference.chapter, reference.verse)}${reference.note ? ` · ${reference.note}` : ''}`}
                onPress={() => onOpenCrossReference(reference)}
                style={{ justifyContent: 'flex-start', paddingHorizontal: 0 }}
              />
            ))}
            {attributions.map((attribution) => (
              <BText key={attribution} variant="caption" soft>{attribution}</BText>
            ))}
          </View>
        ) : null}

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
          <Button
            small
            variant="soft"
            icon={memorized ? 'school' : 'school-outline'}
            label={memorized ? 'Remove memory verse' : 'Memorize'}
            onPress={onMemorize}
          />
          <Button small variant="soft" icon="image-outline" label="Verse image" onPress={onCreateImage} />
          <Button small variant="soft" icon="easel-outline" label="Project" onPress={onProject} />
          <Button small variant="soft" icon="copy-outline" label={copied ? 'Copied' : 'Copy'} onPress={copy} />
          <Button
            small
            variant="soft"
            icon="share-outline"
            label="Share"
            onPress={() => Share.share({ message: quote })}
          />
        </View>
      </ScrollView>
    </Sheet>
  );
}

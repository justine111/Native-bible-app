import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, Share, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import Ionicons from "../beui/Icon";
import { BText, HIGHLIGHTS, Sheet, fonts, radius, space, useTheme } from '../beui';
import { VPill, VTile } from './vui';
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
  onCompare,
  onOpenCrossReference,
}) {
  const t = useTheme();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCopied(false);
  }, [target]);

  if (!target) return <Sheet visible={false} onClose={onClose} />;

  const firstRef = formatRef(target.book, target.chapter, target.verse);
  const ref = target.endVerse && target.endVerse > target.verse
    ? `${firstRef}\u2013${target.endVerse}`
    : firstRef;
  const quote = `\u201C${target.text}\u201D\n${ref} (${versionAbbr})`;
  const attributions = [...new Set(crossReferences.map((item) => item.attribution).filter(Boolean))];

  const copy = async () => {
    await Clipboard.setStringAsync(quote);
    setCopied(true);
  };

  return (
    <Sheet visible onClose={onClose} title={ref}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: space.sm }}>
        <View
          style={{
            borderLeftWidth: 3,
            borderLeftColor: t.accent,
            paddingLeft: space.md,
            marginBottom: space.lg,
          }}
        >
          <BText
            style={{ fontFamily: fonts.scripture, fontSize: 16, lineHeight: 25 }}
            numberOfLines={5}
          >
            {target.text}
          </BText>
        </View>

        {crossReferencesError ? (
          <BText variant="caption" color={t.danger} style={{ marginBottom: space.md }}>
            Could not load cross-references: {String(crossReferencesError.message || crossReferencesError)}
          </BText>
        ) : crossReferences.length ? (
          <View style={{ gap: space.xs, marginBottom: space.md }}>
            <BText variant="label" soft>Cross-references</BText>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
              {crossReferences.map((reference) => (
                <VPill
                  key={`${reference.book}:${reference.chapter}:${reference.verse}`}
                  small
                  tone="outline"
                  label={`${formatRef(reference.book, reference.chapter, reference.verse)}${reference.note ? ` \u00B7 ${reference.note}` : ''}`}
                  onPress={() => onOpenCrossReference(reference)}
                />
              ))}
            </View>
            {attributions.map((attribution) => (
              <BText key={attribution} variant="caption" soft>{attribution}</BText>
            ))}
          </View>
        ) : null}

        <View style={{ gap: space.xs, marginBottom: space.lg }}>
          <BText variant="label" soft>Highlight</BText>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingVertical: 4 }}>
            {HIGHLIGHTS.map((h) => {
              const selected = highlight === h.id;
              return (
                <Pressable
                  key={h.id}
                  onPress={() => onHighlight(selected ? null : h.id)}
                  accessibilityRole="button"
                  accessibilityLabel={`${h.id} highlight`}
                  accessibilityState={{ selected }}
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 18,
                    backgroundColor: h.color,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderWidth: selected ? 2.5 : 1,
                    borderColor: selected ? t.ink : 'rgba(0,0,0,0.12)',
                  }}
                >
                  {selected ? <Ionicons name="checkmark" size={18} color="#14213B" /> : null}
                </Pressable>
              );
            })}
            {highlight ? (
              <Pressable
                onPress={() => onHighlight(null)}
                accessibilityRole="button"
                accessibilityLabel="Remove highlight"
                style={{
                  height: 36,
                  paddingHorizontal: 12,
                  borderRadius: radius.pill,
                  borderWidth: 1,
                  borderColor: t.line,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <BText variant="caption" soft>Clear</BText>
              </Pressable>
            ) : null}
          </ScrollView>
        </View>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: space.md }}>
          <VTile icon="headset" label="Listen" onPress={onListen} disabled={!onListen} />
          {onCompare ? <VTile icon="git-compare-outline" label="Compare" onPress={onCompare} /> : null}
          <VTile
            icon={bookmarked ? 'bookmark' : 'bookmark-outline'}
            label={bookmarked ? 'Saved' : 'Bookmark'}
            active={bookmarked}
            onPress={onBookmark}
          />
          <VTile icon="create-outline" label="Note" onPress={onNote} />
          <VTile
            icon={memorized ? 'school' : 'school-outline'}
            label={memorized ? 'Memorized' : 'Memorize'}
            active={memorized}
            onPress={onMemorize}
          />
          <VTile icon="image-outline" label="Image" onPress={onCreateImage} />
          <VTile icon="easel-outline" label="Project" onPress={onProject} />
          <VTile icon={copied ? 'checkmark' : 'copy-outline'} label={copied ? 'Copied' : 'Copy'} onPress={copy} />
          <VTile icon="share-outline" label="Share" onPress={() => Share.share({ message: quote })} />
        </View>
      </ScrollView>
    </Sheet>
  );
}

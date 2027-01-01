import React, { useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import {
  BText,
  Screen,
  fonts,
  radius,
  space,
  useTheme,
} from '../beui';
import { Button, IconButton } from '../components/vui';
import { AppAlert as Alert } from '../services/appDialog';
import { formatRef } from '../data/books';

const CARD_STYLES = [
  { id: 'midnight', background: '#071A3A', foreground: '#FFFFFF', accent: '#AFC7FF' },
  { id: 'linen', background: '#F3EBDD', foreground: '#243047', accent: '#385B9D' },
  { id: 'sage', background: '#173C35', foreground: '#FFFFFF', accent: '#C6E5CB' },
];

export default function VerseCardScreen({ navigation, route }) {
  const t = useTheme();
  const cardRef = useRef(null);
  const [styleIndex, setStyleIndex] = useState(0);
  const [sharing, setSharing] = useState(false);
  const { book, chapter, verse, text, versionAbbr, attribution } = route.params || {};
  const style = CARD_STYLES[styleIndex];

  const share = async () => {
    if (!cardRef.current || sharing) return;
    setSharing(true);
    try {
      if (!(await Sharing.isAvailableAsync())) throw new Error('Image sharing is not available on this device.');
      const uri = await captureRef(cardRef.current, { format: 'png', quality: 1 });
      await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'Share verse image' });
    } catch (error) {
      Alert.alert('Could not share image', String(error.message || error));
    } finally {
      setSharing(false);
    }
  };

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.sm }}>
        <IconButton icon="chevron-back" label="Back" onPress={() => navigation.goBack()} />
        <BText variant="heading" style={{ flex: 1 }}>Verse image</BText>
      </View>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: space.lg, gap: space.lg }}>
        <View
          ref={cardRef}
          collapsable={false}
          style={{
            minHeight: 420,
            padding: space.xl,
            justifyContent: 'space-between',
            borderRadius: radius.lg,
            backgroundColor: style.background,
          }}
        >
          <BText variant="caption" style={{ color: style.accent, letterSpacing: 2 }}>
            SCRIPTURE · {versionAbbr}
          </BText>
          <BText
            style={{
              color: style.foreground,
              fontFamily: fonts.scripture,
              fontSize: 28,
              lineHeight: 42,
              textAlign: 'center',
            }}
          >
            “{text}”
          </BText>
          <BText variant="label" style={{ color: style.accent, textAlign: 'center' }}>
            {formatRef(book, chapter, verse)}
          </BText>
          {/* {attribution ? (
            <BText variant="caption" style={{ color: style.accent, textAlign: 'center' }}>
              {attribution}
            </BText>
          ) : null} */}
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: space.sm }}>
          {CARD_STYLES.map((option, index) => (
            <Button
              key={option.id}
              small
              variant={styleIndex === index ? 'soft' : 'ghost'}
              label={option.id[0].toUpperCase() + option.id.slice(1)}
              onPress={() => setStyleIndex(index)}
            />
          ))}
        </View>
        <Button label={sharing ? 'Preparing image…' : 'Share verse image'} disabled={sharing} onPress={share} />
        <BText variant="caption" soft style={{ textAlign: 'center' }}>
          The selected verse and version attribution are included in the image.
        </BText>
        <BText variant="caption" soft style={{ color: t.inkSoft, textAlign: 'center' }}>
          Share responsibly; translation licenses may have limits on redistribution.
        </BText>
      </ScrollView>
    </Screen>
  );
}

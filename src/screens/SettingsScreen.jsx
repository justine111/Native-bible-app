import React, { useCallback, useEffect, useState } from 'react';
import { Alert, ScrollView, Switch, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as Speech from 'expo-speech';
import { Ionicons } from '@expo/vector-icons';
import {
  BText,
  Button,
  Chip,
  Divider,
  ProgressBar,
  Row,
  Screen,
  Segmented,
  Sheet,
  Surface,
  space,
  useTheme,
} from '../beui';
import { importTranslation, removeTranslation } from '../db/seed';
import { useVersions } from '../hooks/useVersions';
import { useSettings } from '../store/settings';

const RATES = [
  [0.75, 'Slow'],
  [0.95, 'Normal'],
  [1.15, 'Brisk'],
  [1.35, 'Fast'],
];

function Section({ title, children }) {
  return (
    <View style={{ gap: space.sm }}>
      <BText variant="heading" style={{ paddingHorizontal: space.lg }}>
        {title}
      </BText>
      {children}
    </View>
  );
}

export default function SettingsScreen() {
  const t = useTheme();
  const s = useSettings();
  const { versions, refresh } = useVersions();
  const [voices, setVoices] = useState([]);
  const [voiceSheet, setVoiceSheet] = useState(false);
  const [importing, setImporting] = useState(null); // null | progress 0..1

  useEffect(() => {
    Speech.getAvailableVoicesAsync()
      .then((all) =>
        setVoices(
          all
            .filter((v) => (v.language || '').toLowerCase().startsWith('en'))
            .sort((a, b) => a.name.localeCompare(b.name))
        )
      )
      .catch(() => setVoices([]));
  }, []);

  const currentVoice = voices.find((v) => v.identifier === s.voiceId);

  const previewVoice = useCallback(
    (identifier) => {
      Speech.stop();
      const opts = { language: 'en-US', rate: s.speechRate };
      if (identifier) opts.voice = identifier;
      Speech.speak('This is how your chapters will sound.', opts);
    },
    [s.speechRate]
  );

  const pickImport = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({ type: 'application/json', copyToCacheDirectory: true });
      if (res.canceled || !res.assets || !res.assets.length) return;
      setImporting(0);
      const response = await fetch(res.assets[0].uri);
      const json = await response.json();
      await importTranslation(json, setImporting);
      await refresh();
      s.setVersion(json.id);
      Alert.alert('Version added', `${json.abbr} is ready to read.`);
    } catch (e) {
      Alert.alert('Could not import', String(e.message || e));
    } finally {
      setImporting(null);
    }
  };

  const confirmRemove = (v) =>
    Alert.alert(`Remove ${v.abbr}?`, 'Your notes, highlights and bookmarks stay. You can import it again later.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          await removeTranslation(v.id);
          if (s.version === v.id) s.setVersion('kjv');
          refresh();
        },
      },
    ]);

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ paddingVertical: space.lg, gap: space.xl }}>
        <BText variant="display" style={{ paddingHorizontal: space.lg }}>
          Settings
        </BText>

        <Section title="Appearance">
          <View style={{ paddingHorizontal: space.lg }}>
            <Segmented
              value={s.themeMode}
              onChange={s.setThemeMode}
              options={[
                { value: 'system', label: 'System' },
                { value: 'light', label: 'Light' },
                { value: 'dark', label: 'Dark' },
              ]}
            />
          </View>
        </Section>

        <Section title="Bible version">
          {versions.map((v) => (
            <Row
              key={v.id}
              title={`${v.abbr}  ${v.name}`}
              subtitle={v.note}
              onPress={() => s.setVersion(v.id)}
              right={
                v.id === s.version ? (
                  <Ionicons name="checkmark" size={20} color={t.accent} />
                ) : v.source === 'imported' ? (
                  <Button small variant="ghost" label="Remove" onPress={() => confirmRemove(v)} />
                ) : null
              }
            />
          ))}
          <View style={{ paddingHorizontal: space.lg, gap: space.sm }}>
            <Button
              variant="soft"
              icon="download-outline"
              label="Import a version"
              onPress={pickImport}
              disabled={importing !== null}
            />
            {importing !== null ? <ProgressBar value={importing} /> : null}
            <BText variant="caption" soft>
              NIV, ESV and other copyrighted versions are not bundled. If you have a licence, import your own
              copy as a JSON file. The format is in the README.
            </BText>
          </View>
        </Section>

        <Section title="Audio narration">
          <Row
            title="Voice"
            subtitle={currentVoice ? currentVoice.name : 'Device default'}
            onPress={() => setVoiceSheet(true)}
            right={<Ionicons name="chevron-forward" size={18} color={t.inkSoft} />}
          />
          <View style={{ paddingHorizontal: space.lg, flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {RATES.map(([rate, label]) => (
              <Chip
                key={rate}
                label={label}
                selected={s.speechRate === rate}
                onPress={() => {
                  s.setSpeechRate(rate);
                }}
              />
            ))}
          </View>
          <Row
            title="Keep going into the next chapter"
            subtitle="Narration continues until you stop it."
            right={<Switch value={s.autoAdvance} onValueChange={s.setAutoAdvance} trackColor={{ true: t.accent }} />}
          />
        </Section>

        <Section title="About">
          <Surface style={{ marginHorizontal: space.lg }}>
            <BText variant="caption" soft>
              KJV, BSB and ASV are public domain and stored on your phone. Narration uses your phone's text to
              speech voices, so it works offline for every chapter.
            </BText>
          </Surface>
        </Section>
      </ScrollView>

      <Sheet visible={voiceSheet} onClose={() => setVoiceSheet(false)} title="Narration voice">
        <ScrollView>
          <Row
            title="Device default"
            style={{ paddingHorizontal: 0 }}
            right={!s.voiceId ? <Ionicons name="checkmark" size={20} color={t.accent} /> : null}
            onPress={() => {
              s.setVoiceId(null);
              previewVoice(null);
            }}
          />
          <Divider />
          {voices.map((v) => (
            <Row
              key={v.identifier}
              title={v.name}
              subtitle={v.language}
              style={{ paddingHorizontal: 0 }}
              right={v.identifier === s.voiceId ? <Ionicons name="checkmark" size={20} color={t.accent} /> : null}
              onPress={() => {
                s.setVoiceId(v.identifier);
                previewVoice(v.identifier);
              }}
            />
          ))}
          {!voices.length ? (
            <BText variant="caption" soft style={{ paddingVertical: space.md }}>
              No English voices were reported by this device. Install one in your system text to speech settings.
            </BText>
          ) : null}
        </ScrollView>
      </Sheet>
    </Screen>
  );
}

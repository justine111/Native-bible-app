import { useEffect, useState } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_VERSION } from '../data/versions';

export const useSettings = create(
  persist(
    (set) => ({
      version: DEFAULT_VERSION,
      position: { book: 43, chapter: 1 }, // last place read
      lastStoryId: null,
      fontScale: 1,
      themeMode: 'dark', // 'system' | 'light' | 'dark'
      readingTheme: 'paper',
      scriptureFont: 'literata',
      lineSpacing: 1.62,
      paragraphMode: false,
      speechRate: 0.95,
      voiceProfileId: 'girl-1',
      voiceId: null,
      voiceLanguage: null,
      narrationMode: 'auto',
      narrationSource: 'device',
      audioBibleStableId: null,
      autoAdvance: true, // keep narrating into the next chapter
      readingReminder: { enabled: false, hour: 8, minute: 0 },
      allowOnlineContent: false,

      // Profile & future cloud-sync metadata
      profileHandle: null,
      avatarType: 'initials', // 'initials' | 'dicebear' | 'photo'
      avatarStyle: 'lorelei',
      avatarSeed: 'versea-reader',
      avatarUri: null,
      cloudSyncQueued: false,

      setVersion: (version) => set({ version }),
      setPosition: (book, chapter) => set({ position: { book, chapter } }),
      setLastStoryId: (lastStoryId) => set({ lastStoryId }),
      setFontScale: (fontScale) => set({ fontScale }),
      setThemeMode: (themeMode) => set({ themeMode }),
      setReadingTheme: (readingTheme) => set({ readingTheme }),
      setScriptureFont: (scriptureFont) => set({ scriptureFont }),
      setLineSpacing: (lineSpacing) => set({ lineSpacing }),
      setParagraphMode: (paragraphMode) => set({ paragraphMode }),
      setSpeechRate: (speechRate) => set({ speechRate }),
      setVoiceProfileId: (voiceProfileId) => set({ voiceProfileId }),
      setVoiceId: (voiceId) => set({ voiceId }),
      setVoiceLanguage: (voiceLanguage) => set({ voiceLanguage }),
      setNarrationMode: (narrationMode) => set({ narrationMode }),
      setNarrationSource: (narrationSource) => set({ narrationSource }),
      setAudioBibleStableId: (audioBibleStableId) => set({ audioBibleStableId }),
      setAutoAdvance: (autoAdvance) => set({ autoAdvance }),
      setReadingReminder: (readingReminder) => set({ readingReminder }),
      setAllowOnlineContent: (allowOnlineContent) => set({ allowOnlineContent }),

      setProfileMeta: (meta) =>
        set((state) => ({
          profileHandle:
            meta.profileHandle !== undefined ? meta.profileHandle : state.profileHandle,
          avatarType: meta.avatarType ?? state.avatarType,
          avatarStyle: meta.avatarStyle ?? state.avatarStyle,
          avatarSeed: meta.avatarSeed ?? state.avatarSeed,
          avatarUri: meta.avatarUri !== undefined ? meta.avatarUri : state.avatarUri,
          cloudSyncQueued:
            meta.cloudSyncQueued !== undefined ? meta.cloudSyncQueued : state.cloudSyncQueued,
        })),
      setCloudSyncQueued: (cloudSyncQueued) => set({ cloudSyncQueued }),
    }),
    {
      name: 'bible-settings-v1',
      storage: createJSONStorage(() => AsyncStorage),
      version: 3,
      migrate: (persisted) => {
        if (!persisted || typeof persisted !== 'object') return {};
        return {
          ...persisted,
          readingReminder:
            persisted.readingReminder &&
            typeof persisted.readingReminder === 'object'
              ? {
                  enabled: false,
                  hour: 8,
                  minute: 0,
                  ...persisted.readingReminder,
                }
              : { enabled: false, hour: 8, minute: 0 },
          fontScale: Number.isFinite(persisted.fontScale) ? persisted.fontScale : 1,
          lineSpacing: Number.isFinite(persisted.lineSpacing) ? persisted.lineSpacing : 1.62,
          speechRate: Number.isFinite(persisted.speechRate) ? persisted.speechRate : 0.95,
          profileHandle: persisted.profileHandle ?? null,
          avatarType: persisted.avatarType ?? 'initials',
          avatarStyle: persisted.avatarStyle ?? 'lorelei',
          avatarSeed: persisted.avatarSeed ?? 'versea-reader',
          avatarUri: persisted.avatarUri ?? null,
          cloudSyncQueued: Boolean(persisted.cloudSyncQueued),
        };
      },
    }
  )
);

export function useSettingsHydrated() {
  const [hydrated, setHydrated] = useState(useSettings.persist.hasHydrated());
  useEffect(() => {
    const unsub = useSettings.persist.onFinishHydration(() => setHydrated(true));
    setHydrated(useSettings.persist.hasHydrated());
    return unsub;
  }, []);
  return hydrated;
}
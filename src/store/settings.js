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
      fontScale: 1,
      themeMode: 'system', // 'system' | 'light' | 'dark'
      speechRate: 0.95,
      voiceId: null,
      autoAdvance: true, // keep narrating into the next chapter

      setVersion: (version) => set({ version }),
      setPosition: (book, chapter) => set({ position: { book, chapter } }),
      setFontScale: (fontScale) => set({ fontScale }),
      setThemeMode: (themeMode) => set({ themeMode }),
      setSpeechRate: (speechRate) => set({ speechRate }),
      setVoiceId: (voiceId) => set({ voiceId }),
      setAutoAdvance: (autoAdvance) => set({ autoAdvance }),
    }),
    {
      name: 'bible-settings-v1',
      storage: createJSONStorage(() => AsyncStorage),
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

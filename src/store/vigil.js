import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

const todayKey = () => new Date().toISOString().slice(0, 10);

const yesterdayKey = () => {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return d.toISOString().slice(0, 10);
};

export const useVigilStore = create(
  persist(
    (set, get) => ({
      streakDays: 1,
      lastActiveDate: null,
      prayers: [
        {
          id: 'welcome-prayer',
          title: 'Peace for the week ahead',
          body: 'Lord, steady my heart and guide my steps today.',
          answered: false,
          createdAt: Date.now(),
          answeredAt: null,
        },
      ],

      recordDailyCheckIn: () => {
        const today = todayKey();
        const { lastActiveDate, streakDays } = get();
        if (lastActiveDate === today) return;
        const nextStreak = lastActiveDate === yesterdayKey() ? streakDays + 1 : 1;
        set({ lastActiveDate: today, streakDays: nextStreak });
      },

      addPrayer: (title, body) => {
        const item = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          title: title.trim() || 'Untitled prayer',
          body: (body || '').trim(),
          answered: false,
          createdAt: Date.now(),
          answeredAt: null,
        };
        set((state) => ({ prayers: [item, ...state.prayers] }));
      },

      togglePrayerAnswered: (id) => {
        set((state) => ({
          prayers: state.prayers.map((p) =>
            p.id === id
              ? {
                  ...p,
                  answered: !p.answered,
                  answeredAt: !p.answered ? Date.now() : null,
                }
              : p,
          ),
        }));
      },

      deletePrayer: (id) => {
        set((state) => ({
          prayers: state.prayers.filter((p) => p.id !== id),
        }));
      },
    }),
    {
      name: 'versea-vigil-v1',
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);

import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

const todayKey = () => new Date().toISOString().slice(0, 10);

const yesterdayKey = () => {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return d.toISOString().slice(0, 10);
};

// Calendar day in the phone's local time, used for the "prayed" tracker.
export const localDateKey = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

export const PRAYER_CATEGORIES = [
  { id: 'adoration', label: 'Adoration', icon: 'sunny-outline' },
  { id: 'confession', label: 'Confession', icon: 'water-outline' },
  { id: 'thanks', label: 'Thanks', icon: 'heart-outline' },
  { id: 'request', label: 'Request', icon: 'hand-left-outline' },
  { id: 'intercession', label: 'For others', icon: 'people-outline' },
];

// Fills in the fields older prayers do not have.
export function normalizePrayer(p) {
  return {
    category: 'request',
    verse: null, // { book, chapter, verse }
    reminder: { enabled: false, hour: 19, minute: 0, notificationId: null },
    prayedDates: [],
    ...p,
    reminder: { enabled: false, hour: 19, minute: 0, notificationId: null, ...(p.reminder || {}) },
    prayedDates: Array.isArray(p.prayedDates) ? p.prayedDates : [],
  };
}

const makeId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

export const useVigilStore = create(
  persist(
    (set, get) => ({
      streakDays: 1,
      lastActiveDate: null,
      prayers: [
        normalizePrayer({
          id: 'welcome-prayer',
          title: 'Peace for the week ahead',
          body: 'Lord, steady my heart and guide my steps today.',
          answered: false,
          createdAt: Date.now(),
          answeredAt: null,
        }),
      ],

      recordDailyCheckIn: () => {
        const today = todayKey();
        const { lastActiveDate, streakDays } = get();
        if (lastActiveDate === today) return;
        const nextStreak = lastActiveDate === yesterdayKey() ? streakDays + 1 : 1;
        set({ lastActiveDate: today, streakDays: nextStreak });
      },

      addPrayer: (title, body) => {
        const item = normalizePrayer({
          id: makeId(),
          title: title.trim() || 'Untitled prayer',
          body: (body || '').trim(),
          answered: false,
          createdAt: Date.now(),
          answeredAt: null,
        });
        set((state) => ({ prayers: [item, ...state.prayers] }));
      },

      // Creates a prayer, or updates the one with input.id. Returns the id.
      savePrayer: (input) => {
        const id = input.id || makeId();
        set((state) => {
          const existing = state.prayers.find((p) => p.id === id);
          const base = normalizePrayer(existing || { id, createdAt: Date.now(), answered: false, answeredAt: null });
          const answered = input.answered === undefined ? base.answered : !!input.answered;
          const item = {
            ...base,
            ...input,
            id,
            title: (input.title ?? base.title).trim() || 'Untitled prayer',
            body: (input.body ?? base.body).trim(),
            answered,
            answeredAt: answered ? (base.answered ? base.answeredAt : Date.now()) : null,
          };
          return {
            prayers: existing ? state.prayers.map((p) => (p.id === id ? item : p)) : [item, ...state.prayers],
          };
        });
        return id;
      },

      // Records that the prayer was prayed today (one mark per day).
      markPrayed: (id) => {
        const today = localDateKey();
        set((state) => ({
          prayers: state.prayers.map((p) => {
            if (p.id !== id) return p;
            const n = normalizePrayer(p);
            if (n.prayedDates.includes(today)) return p;
            return { ...n, prayedDates: [...n.prayedDates, today].slice(-120) };
          }),
        }));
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
      version: 2,
      storage: createJSONStorage(() => AsyncStorage),
      migrate: (persisted) => {
        if (!persisted || typeof persisted !== 'object') return {};
        return {
          ...persisted,
          prayers: Array.isArray(persisted.prayers)
            ? persisted.prayers.map(normalizePrayer)
            : [],
        };
      },
    },
  ),
);

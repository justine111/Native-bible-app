import AsyncStorage from '@react-native-async-storage/async-storage';
import { Image } from 'react-native';
import { getLocalDayNumber } from '../data/dailyBackgrounds';

const ACCESS_KEY = process.env.EXPO_PUBLIC_UNSPLASH_ACCESS_KEY;
const API = 'https://api.unsplash.com/photos/random';
const TODAY_KEY = 'versea-unsplash-photo-today-v1';

const QUERIES = [
  'nature',
  'mountains',
  'sunrise',
  'ocean',
  'forest',
  'sky',
];

async function readJson(key) {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

// Returns { source, credit } for today, or null when offline or Unsplash is not configured.
export async function getDailyPhoto() {
  const day = getLocalDayNumber();
  const cached = await readJson(TODAY_KEY);
  if (cached && cached.day === day) {
    return { source: { uri: cached.uri }, credit: cached.credit };
  }
  if (!ACCESS_KEY) return null;

  const query = QUERIES[day % QUERIES.length];
  const params = new URLSearchParams({
    query,
    orientation: 'portrait',
    content_filter: 'high',
  });
  const response = await fetch(`${API}?${params.toString()}`, {
    headers: {
      Accept: 'application/json',
      'Accept-Version': 'v1',
      Authorization: `Client-ID ${ACCESS_KEY}`,
    },
  });
  if (!response.ok) throw new Error(`Unsplash returned ${response.status}`);

  const photo = await response.json();
  const baseUri = photo.urls?.regular || photo.urls?.full;
  if (!baseUri || !photo.links?.html) throw new Error('Unsplash returned an invalid photo');
  const uri = `${baseUri}?fm=jpg&w=1600&fit=max`;

  const credit = {
    author: photo.user?.name || 'Unsplash photographer',
    license: 'Unsplash',
    url: `${photo.links.html}?utm_source=versea&utm_medium=referral&utm_campaign=daily-verse`,
  };
  await Image.prefetch(uri).catch(() => {});
  await AsyncStorage.setItem(TODAY_KEY, JSON.stringify({ day, uri, credit }));
  return { source: { uri }, credit };
}

import AsyncStorage from '@react-native-async-storage/async-storage';
import { Image } from 'react-native';
import { getLocalDayNumber } from '../data/dailyBackgrounds';

// Daily photo from Wikimedia Commons "Featured pictures" (free, no API key, open licences).
// Replace the contact part of USER_AGENT with your own app name and email, as Wikimedia asks.
const USER_AGENT = 'Versea/1.0 (https://example.com; contact@example.com)';
const API = 'https://commons.wikimedia.org/w/api.php';
const CATEGORIES = [
  'Featured_pictures_of_landscapes',
  'Featured_pictures_of_mountains',
  'Featured_pictures_of_coasts',
];
const POOL_KEY = 'versea-photo-pool-v1';
const TODAY_KEY = 'versea-photo-today-v1';
const POOL_MAX_AGE = 14 * 86400000;
const BATCH = 8;

const headers = { 'Api-User-Agent': USER_AGENT };

async function api(params) {
  const query = new URLSearchParams({ format: 'json', formatversion: '2', origin: '*', ...params });
  const response = await fetch(`${API}?${query}`, { headers });
  if (!response.ok) throw new Error(`Wikimedia returned ${response.status}`);
  return response.json();
}

async function readJson(key) {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

// Titles of every candidate photo, cached for two weeks.
async function getPool() {
  const cached = await readJson(POOL_KEY);
  if (cached && cached.titles?.length && Date.now() - cached.at < POOL_MAX_AGE) return cached.titles;
  const lists = await Promise.all(
    CATEGORIES.map((category) =>
      api({
        action: 'query',
        list: 'categorymembers',
        cmtitle: `Category:${category}`,
        cmtype: 'file',
        cmlimit: '500',
      }).then((json) => (json.query?.categorymembers || []).map((m) => m.title))
    )
  );
  const titles = [...new Set(lists.flat())].filter((t) => /\.jpe?g$/i.test(t)).sort();
  if (!titles.length) throw new Error('No photos found');
  await AsyncStorage.setItem(POOL_KEY, JSON.stringify({ at: Date.now(), titles }));
  return titles;
}

export function cleanText(html = '') {
  return html
    .replace(/<[^>]*>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

// Same photo for everyone on the same day. The step is a prime, so neighbouring days differ.
export function pickIndexes(day, length, count) {
  const start = (day * 7919) % length;
  return Array.from({ length: count }, (_, i) => (start + i) % length);
}

async function loadBatch(titles) {
  const json = await api({
    action: 'query',
    titles: titles.join('|'),
    prop: 'imageinfo',
    iiprop: 'url|size|mime|extmetadata',
    iiurlwidth: '1000',
    iiextmetadatafilter: 'Artist|LicenseShortName',
  });
  const byTitle = new Map((json.query?.pages || []).map((p) => [p.title, p]));
  for (const title of titles) {
    const info = byTitle.get(title)?.imageinfo?.[0];
    if (!info || info.mime !== 'image/jpeg' || !info.thumburl) continue;
    const ratio = info.width / info.height;
    if (ratio < 1.2 || ratio > 2.2) continue; // skip tall photos and extreme panoramas
    const meta = info.extmetadata || {};
    return {
      uri: info.thumburl,
      credit: {
        author: cleanText(meta.Artist?.value).slice(0, 40) || 'Unknown',
        license: cleanText(meta.LicenseShortName?.value) || 'Open licence',
        url: info.descriptionurl,
      },
    };
  }
  return null;
}

// Returns { source, credit } for today, or null when offline and nothing is cached for today.
export async function getDailyPhoto() {
  const day = getLocalDayNumber();
  const cached = await readJson(TODAY_KEY);
  if (cached && cached.day === day) {
    return { source: { uri: cached.uri, headers: { 'User-Agent': USER_AGENT } }, credit: cached.credit };
  }
  const pool = await getPool();
  const indexes = pickIndexes(day, pool.length, BATCH * 3);
  for (let i = 0; i < indexes.length; i += BATCH) {
    const found = await loadBatch(indexes.slice(i, i + BATCH).map((n) => pool[n]));
    if (found) {
      await Image.prefetch(found.uri).catch(() => {});
      await AsyncStorage.setItem(TODAY_KEY, JSON.stringify({ day, uri: found.uri, credit: found.credit }));
      return { source: { uri: found.uri, headers: { 'User-Agent': USER_AGENT } }, credit: found.credit };
    }
  }
  return null;
}

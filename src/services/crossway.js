const API_BASE = 'https://api.esv.org/v3/passage/text/';
const ATTRIBUTION =
  'Scripture quotations are from the ESV® Bible (The Holy Bible, English Standard Version®), copyright © 2001 by Crossway, a publishing ministry of Good News Publishers. Used by permission. All rights reserved.';

function getApiKey() {
  const key = process.env.EXPO_PUBLIC_CROSSWAY_APP_KEY;
  if (!key) throw new Error('Crossway is not configured. Add EXPO_PUBLIC_CROSSWAY_APP_KEY to .env.local.');
  return key;
}

export function listCrosswayBibles() {
  if (!process.env.EXPO_PUBLIC_CROSSWAY_APP_KEY) return [];
  return [
    {
      id: 'esv:esv',
      remoteId: 'esv',
      abbr: 'ESV',
      name: 'English Standard Version',
      note: 'Online · Crossway',
      language: 'en',
      source: 'online',
      loaded: true,
    },
  ];
}

export function parseCrosswayChapter(text) {
  const marker = /\[(\d+)\]\s*/g;
  const matches = [];
  let match;
  while ((match = marker.exec(text))) {
    matches.push({ verse: Number(match[1]), start: match.index, end: marker.lastIndex });
  }
  if (!matches.length) throw new Error('Crossway returned a chapter without verse markers.');

  return matches
    .map((item, index) => ({
      verse: item.verse,
      text: text
        .slice(item.end, matches[index + 1]?.start ?? text.length)
        .replace(/\s+/g, ' ')
        .trim(),
    }))
    .filter((verse) => verse.text);
}

export async function getCrosswayChapter(remoteId, book, chapter) {
  if (remoteId !== 'esv' || !book || !Number.isInteger(chapter) || chapter < 1) {
    throw new Error('Invalid Crossway chapter reference.');
  }
  const query = new URLSearchParams({
    q: `${book.name} ${chapter}`,
    'include-passage-references': 'false',
    'include-verse-numbers': 'true',
    'include-first-verse-numbers': 'false',
    'include-footnotes': 'false',
    'include-headings': 'false',
    'include-short-copyright': 'false',
    'include-copyright': 'false',
    'include-passage-horizontal-lines': 'false',
    'include-selahs': 'false',
  });
  const response = await fetch(`${API_BASE}?${query}`, {
    headers: {
      Accept: 'application/json',
      Authorization: `Token ${getApiKey()}`,
    },
  });
  const body = await response.text();
  let data;
  try {
    data = JSON.parse(body);
  } catch {
    throw new Error(`Crossway returned invalid JSON (${response.status}).`);
  }
  if (!response.ok) {
    const message = data.message || data.error || `Crossway request failed (${response.status}).`;
    throw new Error(message);
  }
  if (!Array.isArray(data.passages) || typeof data.passages[0] !== 'string') {
    throw new Error('Crossway returned no chapter content.');
  }
  return {
    verses: parseCrosswayChapter(data.passages[0]),
    attribution: ATTRIBUTION,
  };
}

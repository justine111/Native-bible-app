const API_BASE = 'https://api.scripture.api.bible/v1';
const metadataCache = new Map();

const VERSIONS = [
  {
    id: '78a9f6124f344018-01',
    abbr: 'NIV',
    name: 'New International Version 2011',
  },
  {
    id: 'd6e14a625393b4da-01',
    abbr: 'NLT',
    name: 'New Living Translation',
  },
  {
    id: '63097d2a0a2f7db3-01',
    abbr: 'NKJV',
    name: 'New King James Version',
  },
];

const BOOK_CODES = {
  26: 'EZK',
  29: 'JOL',
  34: 'NAM',
};

function getApiKey() {
  const key = process.env.EXPO_PUBLIC_API_BIBLE_APP_KEY;
  if (!key) throw new Error('API.Bible is not configured. Add EXPO_PUBLIC_API_BIBLE_APP_KEY to .env.local.');
  return key;
}

async function requestJson(path) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      Accept: 'application/json',
      'api-key': getApiKey(),
    },
  });
  const body = await response.text();
  let data;
  try {
    data = JSON.parse(body);
  } catch {
    throw new Error(`API.Bible returned invalid JSON (${response.status}).`);
  }
  if (!response.ok) {
    const message = data.message || data.error || `API.Bible request failed (${response.status}).`;
    throw new Error(message);
  }
  return data;
}

export function listApiBibleBibles() {
  if (!process.env.EXPO_PUBLIC_API_BIBLE_APP_KEY) return [];
  return VERSIONS.map((version) => ({
    id: `api:${version.id}`,
    remoteId: version.id,
    abbr: version.abbr,
    name: version.name,
    note: 'Online · API.Bible',
    language: 'en',
    source: 'online',
    loaded: true,
  }));
}

async function getBibleMetadata(id) {
  if (metadataCache.has(id)) return metadataCache.get(id);
  const response = await requestJson(`/bibles/${encodeURIComponent(id)}`);
  const attribution = response.data?.copyright?.trim();
  if (!attribution) throw new Error(`${response.data?.name || 'This Bible'} has no display attribution.`);
  metadataCache.set(id, attribution);
  return attribution;
}

export function parseApiBibleChapter(text) {
  const marker = /\[(\d+)\]\s*/g;
  const matches = [];
  let match;
  while ((match = marker.exec(text))) {
    matches.push({ verse: Number(match[1]), start: match.index, end: marker.lastIndex });
  }
  if (!matches.length) throw new Error('API.Bible returned a chapter without verse markers.');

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

export async function getApiBibleChapter(remoteId, book, chapter) {
  const bookInfo = book;
  if (!VERSIONS.some((version) => version.id === remoteId) || !bookInfo || !Number.isInteger(chapter) || chapter < 1) {
    throw new Error('Invalid API.Bible chapter reference.');
  }
  const bookCode = BOOK_CODES[bookInfo.id] || bookInfo.abbr.toUpperCase();
  const chapterId = `${bookCode}.${chapter}`;
  const [response, attribution] = await Promise.all([
    requestJson(
      `/bibles/${encodeURIComponent(remoteId)}/chapters/${encodeURIComponent(chapterId)}?content-type=text&include-notes=false&include-titles=false&include-chapter-numbers=false&include-verse-numbers=true&include-verse-spans=false`
    ),
    getBibleMetadata(remoteId),
  ]);
  if (typeof response.data?.content !== 'string') {
    throw new Error('API.Bible returned no chapter content.');
  }
  return {
    verses: parseApiBibleChapter(response.data.content),
    attribution,
  };
}

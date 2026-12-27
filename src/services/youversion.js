import { BOOKS } from '../data/books';
import { VERSIONS } from '../data/versions';
import { useSettings } from '../store/settings';

const API_BASE = 'https://api.youversion.com/v1';
const responseCache = new Map();
let catalogPromise = null;
const BOOK_CODE_OVERRIDES = { 26: 'EZK', 29: 'JOL', 34: 'NAM' };

function youVersionBookCode(book) {
  return BOOK_CODE_OVERRIDES[book.id] || book.abbr.toUpperCase();
}

function getAppKey() {
  const key = process.env.EXPO_PUBLIC_YOUVERSION_APP_KEY;
  if (!key) throw new Error('YouVersion is not configured. Add EXPO_PUBLIC_YOUVERSION_APP_KEY to .env.local.');
  return key;
}

export function isYouVersionConfigured() {
  return Boolean(process.env.EXPO_PUBLIC_YOUVERSION_APP_KEY);
}

function cacheExpiry(response) {
  const directives = (response.headers.get('Cache-Control') || '').toLowerCase();
  if (/\bno-store\b|\bno-cache\b/.test(directives)) return null;
  const maxAge = directives.match(/(?:^|,)\s*max-age\s*=\s*"?(\d+)"?/);
  if (!maxAge) return null;
  const age = Number(response.headers.get('Age') || 0);
  const remaining = Number(maxAge[1]) - age;
  return remaining > 0 ? Date.now() + remaining * 1000 : null;
}

async function requestJson(path) {
  const appKey = getAppKey();
  const url = `${API_BASE}${path}`;
  const cached = responseCache.get(url);
  if (cached && cached.expiresAt > Date.now()) return cached.data;
  if (cached) responseCache.delete(url);

  const response = await fetch(url, {
    headers: {
      Accept: 'application/json',
      'X-YVP-App-Key': appKey,
    },
  });
  const body = await response.text();
  let data;
  try {
    data = JSON.parse(body);
  } catch (error) {
    throw new Error(`YouVersion returned invalid JSON (${response.status}).`);
  }
  if (!response.ok) {
    const message = data.message || data.error || `YouVersion request failed (${response.status}).`;
    const retryAfter = response.headers.get('Retry-After');
    throw new Error(retryAfter ? `${message} Retry after ${retryAfter} seconds.` : message);
  }

  const expiresAt = cacheExpiry(response);
  if (expiresAt) responseCache.set(url, { data, expiresAt });
  return data;
}

async function getBiblesForLanguage(language) {
  const bibles = [];
  const seenTokens = new Set();
  let pageToken = null;
  do {
    const query = `language_ranges%5B%5D=${encodeURIComponent(language)}&page_size=99${
      pageToken ? `&page_token=${encodeURIComponent(pageToken)}` : ''
    }`;
    const page = await requestJson(`/bibles?${query}`);
    if (!Array.isArray(page.data)) throw new Error('YouVersion returned an invalid Bible catalog.');
    bibles.push(...page.data);
    if (page.next_page_token && seenTokens.has(page.next_page_token)) {
      throw new Error('YouVersion returned a repeated catalog page token.');
    }
    pageToken = page.next_page_token || null;
    if (pageToken) seenTokens.add(pageToken);
  } while (pageToken);
  return bibles;
}

function supportsCanonicalBooks(bible) {
  if (!Array.isArray(bible.books)) return false;
  const available = new Set(bible.books);
  return BOOKS.every((book) => available.has(youVersionBookCode(book)));
}

async function loadYouVersionBibles() {
  const results = await Promise.all(['en', 'tl'].map(getBiblesForLanguage));
  const byId = new Map();
  const bundledAbbreviations = new Set(VERSIONS.map((version) => version.abbr.toLowerCase()));
  for (const bible of results.flat()) {
    if (!supportsCanonicalBooks(bible)) continue;
    const abbr = bible.localized_abbreviation || bible.abbreviation;
    if (!abbr || bundledAbbreviations.has(abbr.toLowerCase())) continue;
    byId.set(bible.id, {
      id: `yv:${bible.id}`,
      remoteId: bible.id,
      abbr,
      name: bible.title || bible.localized_title,
      note: `Online · ${bible.language_tag}`,
      language: bible.language_tag,
      source: 'online',
      loaded: true,
    });
  }
  return [...byId.values()].sort((a, b) => a.language.localeCompare(b.language) || a.name.localeCompare(b.name));
}

export function listYouVersionBibles() {
  if (!catalogPromise) {
    catalogPromise = loadYouVersionBibles().finally(() => {
      catalogPromise = null;
    });
  }
  return catalogPromise;
}

async function getBibleMetadata(id) {
  const metadata = await requestJson(`/bibles/${encodeURIComponent(id)}`);
  const attribution = [metadata.copyright, metadata.promotional_content]
    .map((value) => (typeof value === 'string' ? value.trim() : ''))
    .find(Boolean);
  if (!attribution) throw new Error(`${metadata.title || 'This Bible'} has no display attribution.`);
  return { ...metadata, attribution };
}

function decodeHtmlEntities(text) {
  const named = {
    amp: '&',
    apos: "'",
    copy: '©',
    gt: '>',
    hellip: '…',
    ldquo: '“',
    lsquo: '‘',
    lt: '<',
    mdash: '—',
    nbsp: ' ',
    ndash: '–',
    quot: '"',
    rdquo: '”',
    rsquo: '’',
  };
  return text.replace(/&(#(?:x[\da-f]+|\d+)|[a-z]+);/gi, (entity, value) => {
    if (value[0] !== '#') return named[value.toLowerCase()] || entity;
    const isHex = value[1].toLowerCase() === 'x';
    const codePoint = Number.parseInt(value.slice(isHex ? 2 : 1), isHex ? 16 : 10);
    if (!Number.isFinite(codePoint) || codePoint < 0 || codePoint > 0x10ffff) return entity;
    return String.fromCodePoint(codePoint);
  });
}

export function parseYouVersionVerseHtml(html) {
  const marker = /<span\b(?=[^>]*\bclass=["'][^"']*\byv-v\b[^"']*["'])(?=[^>]*\bv=["'](\d+)["'])[^>]*><\/span>/gi;
  const markers = [];
  let match;
  while ((match = marker.exec(html))) {
    markers.push({ verse: Number(match[1]), start: match.index, end: marker.lastIndex });
  }
  if (!markers.length) throw new Error('YouVersion returned a chapter without verse markers.');

  return markers
    .map((item, index) => {
      const end = markers[index + 1] ? markers[index + 1].start : html.length;
      const text = decodeHtmlEntities(
        html
          .slice(item.end, end)
          .replace(/<span\b[^>]*class=["'][^"']*\byv-vlbl\b[^"']*["'][^>]*>[\s\S]*?<\/span>/gi, '')
          .replace(/<br\s*\/?>/gi, ' ')
          .replace(/<\/(?:p|div|li|h[1-6])\s*>/gi, ' ')
          .replace(/<[^>]*>/g, '')
      )
        .replace(/\s+/g, ' ')
        .trim();
      return { verse: item.verse, text };
    })
    .filter((verse) => verse.text);
}

export async function getYouVersionChapter(remoteId, book, chapter) {
  if (!useSettings.getState().allowOnlineContent) {
    throw new Error('Enable online content in Settings to read YouVersion chapters.');
  }
  const bibleId = Number(remoteId);
  const bookInfo = BOOKS[book - 1];
  if (!Number.isInteger(bibleId) || !bookInfo || !Number.isInteger(chapter) || chapter < 1) {
    throw new Error('Invalid YouVersion chapter reference.');
  }
  const passageId = `${youVersionBookCode(bookInfo)}.${chapter}`;
  const [passage, metadata] = await Promise.all([
    requestJson(
      `/bibles/${bibleId}/passages/${encodeURIComponent(passageId)}?format=html&include_headings=false&include_notes=false`
    ),
    getBibleMetadata(bibleId),
  ]);
  if (typeof passage.content !== 'string') throw new Error('YouVersion returned no chapter content.');
  return { verses: parseYouVersionVerseHtml(passage.content), attribution: metadata.attribution };
}

import { BOOKS } from '../data/books';
import { useSettings } from '../store/settings';
import { listApiBibleBibles, getApiBibleChapter } from './apiBible';
import { listCrosswayBibles, getCrosswayChapter } from './crossway';
import {
  isYouVersionConfigured,
  listYouVersionBibles,
  getYouVersionChapter,
} from './youversion';

export function isOnlineVersion(version) {
  return version.startsWith('yv:') || version.startsWith('api:') || version.startsWith('esv:');
}

const chapterCache = new Map();

export async function listOnlineBibles() {
  const [youVersion, apiBible, crossway] = await Promise.all([
    isYouVersionConfigured() ? listYouVersionBibles() : Promise.resolve([]),
    Promise.resolve(listApiBibleBibles()),
    Promise.resolve(listCrosswayBibles()),
  ]);
  return [...apiBible, ...crossway, ...youVersion];
}

export async function getOnlineChapter(version, book, chapter) {
  if (!useSettings.getState().allowOnlineContent) {
    throw new Error('Enable online content in Settings to read online Bible chapters.');
  }
  const bookInfo = BOOKS[book - 1];
  if (!bookInfo) throw new Error('Invalid Bible book reference.');
  const cacheKey = `${version}:${book}:${chapter}`;
  if (chapterCache.has(cacheKey)) return chapterCache.get(cacheKey);

  let request;
  if (version.startsWith('yv:')) {
    request = getYouVersionChapter(version.slice(3), book, chapter);
  } else if (version.startsWith('api:')) {
    request = getApiBibleChapter(version.slice(4), bookInfo, chapter);
  } else if (version.startsWith('esv:')) {
    request = getCrosswayChapter(version.slice(4), bookInfo, chapter);
  } else {
    throw new Error('Unknown online Bible provider.');
  }
  chapterCache.set(cacheKey, request);
  request.catch(() => chapterCache.delete(cacheKey));
  return request;
}

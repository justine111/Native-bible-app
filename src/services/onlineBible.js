import { BOOKS } from '../data/books';
import { getDb } from '../db/db';
import { useSettings } from '../store/settings';
import { listApiBibleBibles, getApiBibleChapter } from './apiBible';
import { listCrosswayBibles, getCrosswayChapter } from './crossway';
import {
  isYouVersionConfigured,
  listYouVersionBibles,
  getYouVersionChapter,
} from './youversion';

export function isOnlineVersion(version) {
  return typeof version === 'string' &&
    (version.startsWith('yv:') || version.startsWith('api:') || version.startsWith('esv:'));
}

const OFFLINE_DOWNLOAD_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
const ONLINE_DOWNLOAD_POLICIES = {
  api: { allowed: true, maxAgeMs: OFFLINE_DOWNLOAD_MAX_AGE_MS },
  esv: { allowed: true, maxAgeMs: OFFLINE_DOWNLOAD_MAX_AGE_MS },
  yv: { allowed: true, maxAgeMs: OFFLINE_DOWNLOAD_MAX_AGE_MS },
};
const chapterCache = new Map();

function downloadPolicyFor(version) {
  if (typeof version !== 'string') return null;
  if (version.startsWith('api:')) return ONLINE_DOWNLOAD_POLICIES.api;
  if (version.startsWith('esv:')) return ONLINE_DOWNLOAD_POLICIES.esv;
  if (version.startsWith('yv:')) return ONLINE_DOWNLOAD_POLICIES.yv;
  return null;
}

export function canDownloadOnlineVersion(version) {
  const policy = downloadPolicyFor(version);
  return Boolean(policy?.allowed && Number.isFinite(policy.maxAgeMs) && policy.maxAgeMs > 0);
}

export function isOfflineDownloadFresh(version, downloadedAt) {
  const policy = downloadPolicyFor(version);
  return Boolean(
    canDownloadOnlineVersion(version) &&
      policy &&
      Number.isFinite(downloadedAt) &&
      downloadedAt > 0 &&
      downloadedAt <= Date.now() &&
      Date.now() - downloadedAt < policy.maxAgeMs
  );
}

export async function hasOfflineDownload(version) {
  const db = await getDb();
  const row = await db.getFirstAsync(
    'SELECT source, loaded_at FROM translations WHERE id = ?',
    [version]
  );
  return row?.source === 'downloaded' && isOfflineDownloadFresh(version, row.loaded_at);
}

async function getDownloadedChapter(version, book, chapter) {
  const db = await getDb();
  const translation = await db.getFirstAsync(
    'SELECT source, attribution, loaded_at FROM translations WHERE id = ?',
    [version]
  );
  if (
    translation?.source !== 'downloaded' ||
    !isOfflineDownloadFresh(version, translation.loaded_at)
  ) {
    return null;
  }
  const verses = await db.getAllAsync(
    'SELECT verse, text FROM verses WHERE tr = ? AND book = ? AND chapter = ? ORDER BY verse',
    [version, book, chapter]
  );
  return { verses, attribution: translation.attribution };
}

export async function listOnlineBibles() {
  const [youVersion, apiBible, crossway] = await Promise.all([
    isYouVersionConfigured() ? listYouVersionBibles() : Promise.resolve([]),
    Promise.resolve(listApiBibleBibles()),
    Promise.resolve(listCrosswayBibles()),
  ]);
  return [...apiBible, ...crossway, ...youVersion];
}

export async function getOnlineChapter(version, book, chapter, { forceRemote = false } = {}) {
  const bookInfo = BOOKS[book - 1];
  if (!bookInfo) throw new Error('Invalid Bible book reference.');
  if (!forceRemote) {
    const downloaded = await getDownloadedChapter(version, book, chapter);
    if (downloaded) return downloaded;
  }
  if (!useSettings.getState().allowOnlineContent) {
    throw new Error('Enable online content in Settings to read online Bible chapters.');
  }
  const cacheKey = `${version}:${book}:${chapter}`;
  if (forceRemote) chapterCache.delete(cacheKey);
  else if (chapterCache.has(cacheKey)) return chapterCache.get(cacheKey);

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

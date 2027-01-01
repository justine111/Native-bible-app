import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';
import { getDb } from './db';
import { VERSIONS } from '../data/versions';
import { BOOKS } from '../data/books';
import {
  canDownloadOnlineVersion,
  getOnlineChapter,
  isOnlineVersion,
} from '../services/onlineBible';

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

export async function loadedVersionIds() {
  const db = await getDb();
  const rows = await db.getAllAsync('SELECT id FROM translations');
  return rows.map((r) => r.id);
}

export async function listTranslations() {
  const db = await getDb();
  return db.getAllAsync('SELECT id, abbr, name, language, attribution, source, loaded_at FROM translations ORDER BY source, abbr');
}

// books: 66 books -> chapters -> verse strings. Empty strings are verses that
// a translation omits (for example Matthew 17:21 in the BSB) and are skipped.
async function insertTranslation(meta, books, onProgress) {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM verses WHERE tr = ?', [meta.id]);
    const stmt = await db.prepareAsync(
      'INSERT INTO verses (tr, book, chapter, verse, text) VALUES (?, ?, ?, ?, ?)'
    );
    try {
      for (let b = 0; b < books.length; b += 1) {
        const chapters = books[b];
        for (let c = 0; c < chapters.length; c += 1) {
          const verses = chapters[c];
          for (let v = 0; v < verses.length; v += 1) {
            const text = verses[v];
            if (text) await stmt.executeAsync([meta.id, b + 1, c + 1, v + 1, text]);
          }
        }
        if (onProgress) onProgress((b + 1) / books.length);
        await tick();
      }
    } finally {
      await stmt.finalizeAsync();
    }
    await db.runAsync(
      'INSERT OR REPLACE INTO translations (id, abbr, name, language, attribution, source, loaded_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [meta.id, meta.abbr, meta.name, meta.language || 'en', meta.attribution || '', meta.source, Date.now()]
    );
  });
}

export async function seedBundledVersion(id, onProgress) {
  const version = VERSIONS.find((v) => v.id === id);
  if (!version) throw new Error(`Unknown version: ${id}`);
  const asset = Asset.fromModule(version.asset);
  await asset.downloadAsync();
  if (!asset.localUri) throw new Error(`Could not access the bundled ${version.abbr} file.`);
  const contents = await new File(asset.localUri).text();
  const books = JSON.parse(contents);
  await insertTranslation({
    id,
    abbr: version.abbr,
    name: version.name,
    language: version.language || 'en',
    attribution: version.attribution || '',
    source: 'bundled',
  }, books, onProgress);
}

const UNKNOWN_FILE_ATTRIBUTION = 'Source/license not stated in the user-provided file.';

const IMPORT_FILE_PROFILES = {
  tagangbiblia: {
    id: 'tag-ang-biblia',
    abbr: 'TAG',
    name: 'Tagalog Ang Biblia',
    language: 'tl',
  },
  cebpinadayag: {
    id: 'ceb-pinadayag',
    abbr: 'CEB',
    name: 'Cebuano Pinadayag',
    language: 'ceb',
  },
};

function normalizedBookName(name) {
  return name
    .trim()
    .toLowerCase()
    .replace(/^(iii|ii|i)\s+/, (roman) => `${{ i: '1', ii: '2', iii: '3' }[roman.trim()]} `)
    .replace(/\s+of john$/, '')
    .replace(/\s+/g, ' ');
}

export function prepareTranslationImport(json, filename) {
  if (!json || !Array.isArray(json.books) || Array.isArray(json.books[0])) return json;

  const fileKey = String(filename || '')
    .split(/[\\/]/)
    .pop()
    .replace(/\.json$/i, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  const profile = IMPORT_FILE_PROFILES[fileKey];
  if (!profile) {
    throw new Error('Unsupported Bible JSON structure. Select TagAngBiblia.json or CebPinadayag.json.');
  }
  if (json.books.length !== BOOKS.length) {
    throw new Error('"books" must contain 66 books, Genesis to Revelation.');
  }

  const books = json.books.map((book, bookIndex) => {
    const expected = BOOKS[bookIndex];
    if (
      !book ||
      typeof book.name !== 'string' ||
      normalizedBookName(book.name) !== expected.name.toLowerCase()
    ) {
      throw new Error(`Book ${bookIndex + 1} must be ${expected.name} in canonical Bible order.`);
    }
    if (!Array.isArray(book.chapters) || book.chapters.length !== expected.chapters) {
      throw new Error(`${expected.name} must contain ${expected.chapters} chapters.`);
    }

    return book.chapters.map((chapter, chapterIndex) => {
      if (!chapter || !Array.isArray(chapter.verses)) {
        throw new Error(`${expected.name} ${chapterIndex + 1} has no verse list.`);
      }
      const verses = [];
      chapter.verses.forEach((verse) => {
        if (
          !verse ||
          !Number.isInteger(verse.verse) ||
          verse.verse < 1 ||
          typeof verse.text !== 'string'
        ) {
          throw new Error(`${expected.name} ${chapterIndex + 1} contains an invalid verse.`);
        }
        if (verses[verse.verse - 1] !== undefined) {
          throw new Error(`${expected.name} ${chapterIndex + 1} contains a duplicate verse number.`);
        }
        verses[verse.verse - 1] = verse.text;
      });
      return verses;
    });
  });

  return {
    ...json,
    ...profile,
    attribution: json.attribution || UNKNOWN_FILE_ATTRIBUTION,
    books,
    sourceNoticeUnknown: !json.attribution,
  };
}

// Import a licensed version (NIV, ESV, ...) from a JSON file the user owns.
export async function importTranslation(json, onProgress) {
  const { id, abbr, name, language = 'en', attribution = '', books } = json || {};
  if (!id || !/^[a-z0-9_-]{2,16}$/.test(id)) throw new Error('"id" must be 2-16 lowercase letters, numbers, - or _.');
  if (!abbr || !name) throw new Error('"abbr" and "name" are required.');
  if (typeof language !== 'string' || !/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/i.test(language)) {
    throw new Error('"language" must be a language tag such as "en", "tl", or "ceb".');
  }
  if (typeof attribution !== 'string' || !attribution.trim()) {
    throw new Error('"attribution" must identify the translation copyright or license.');
  }
  if (!Array.isArray(books) || books.length !== 66) throw new Error('"books" must contain 66 books, Genesis to Revelation.');
  const ok = books.every((b) =>
    Array.isArray(b) && b.length > 0 && b.every((c) => Array.isArray(c) && c.every((v) => typeof v === 'string'))
  );
  if (!ok) throw new Error('Each book must be a list of chapters, each chapter a list of verse strings.');
  await insertTranslation({ id, abbr, name, language, attribution: attribution.trim(), source: 'imported' }, books, onProgress);
}

export async function importCrossReferenceData(json) {
  const references = json && json.references;
  const attribution = json && json.attribution;
  if (!Array.isArray(references) || !references.length) {
    throw new Error('"references" must be a non-empty array.');
  }
  if (typeof attribution !== 'string' || !attribution.trim()) {
    throw new Error('"attribution" must identify the cross-reference dataset and its license.');
  }
  const validReference = (reference) =>
    reference &&
    Number.isInteger(reference.book) &&
    reference.book >= 1 &&
    reference.book <= BOOKS.length &&
    Number.isInteger(reference.chapter) &&
    reference.chapter >= 1 &&
    reference.chapter <= BOOKS[reference.book - 1].chapters &&
    Number.isInteger(reference.verse) &&
    reference.verse >= 1;
  const rows = references.map((item, index) => {
    if (!validReference(item && item.from) || !validReference(item && item.to)) {
      throw new Error(`Reference ${index + 1} has an invalid from/to Bible reference.`);
    }
    if (item.note != null && typeof item.note !== 'string') {
      throw new Error(`Reference ${index + 1} note must be text.`);
    }
    return [
      item.from.book,
      item.from.chapter,
      item.from.verse,
      item.to.book,
      item.to.chapter,
      item.to.verse,
      item.note || '',
      attribution.trim(),
    ];
  });

  const db = await getDb();
  let inserted = 0;
  await db.withTransactionAsync(async () => {
    const statement = await db.prepareAsync(
      'INSERT OR IGNORE INTO cross_references (source_book, source_chapter, source_verse, target_book, target_chapter, target_verse, note, attribution) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    );
    try {
      for (const row of rows) {
        const result = await statement.executeAsync(row);
        inserted += result.changes;
      }
    } finally {
      await statement.finalizeAsync();
    }
  });
  return inserted;
}

export async function removeTranslation(id) {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM verses WHERE tr = ?', [id]);
    await db.runAsync('DELETE FROM translations WHERE id = ?', [id]);
  });
}

export async function downloadOnlineVersion(version, onProgress) {
  if (!version || !isOnlineVersion(version.id) || !version.abbr || !version.name) {
    throw new Error('Invalid online Bible version.');
  }
  if (!canDownloadOnlineVersion(version.id)) {
    throw new Error('Offline downloads are disabled until this provider permits local storage.');
  }
  const db = await getDb();
  const stagingId = `${version.id}#download`;
  const chapters = BOOKS.flatMap((book) =>
    Array.from({ length: book.chapters }, (_, index) => ({
      book,
      chapter: index + 1,
    }))
  );
  const totalChapters = chapters.length;
  let completedChapters = 0;
  let nextChapter = 0;
  let downloadError = null;
  let writeQueue = Promise.resolve();
  let attribution = '';

  await db.runAsync('DELETE FROM verses WHERE tr = ?', [stagingId]);
  const statement = await db.prepareAsync(
    'INSERT INTO verses (tr, book, chapter, verse, text) VALUES (?, ?, ?, ?, ?)'
  );
  const insertVerse = (values) => {
    const pending = writeQueue.then(() => statement.executeAsync(values));
    writeQueue = pending;
    return pending;
  };
  try {
    const downloadWorker = async () => {
      try {
        while (!downloadError && nextChapter < chapters.length) {
          const { book, chapter } = chapters[nextChapter];
          nextChapter += 1;
          const result = await getOnlineChapter(version.id, book.id, chapter, { forceRemote: true });
          if (!Array.isArray(result.verses) || !result.verses.length) {
            throw new Error(`The provider returned no verses for ${book.name} ${chapter}.`);
          }
          if (!attribution) attribution = result.attribution || '';
          for (const verse of result.verses) {
            if (!Number.isInteger(verse.verse) || typeof verse.text !== 'string') {
              throw new Error(`The provider returned invalid verse data for ${book.name} ${chapter}.`);
            }
            await insertVerse([
              stagingId,
              book.id,
              chapter,
              verse.verse,
              verse.text,
            ]);
          }
          completedChapters += 1;
          if (onProgress) onProgress(completedChapters / totalChapters);
        }
      } catch (error) {
        if (!downloadError) downloadError = error;
      }
    };
    await Promise.all(
      Array.from({ length: Math.min(3, totalChapters) }, () => downloadWorker())
    );
    if (downloadError) throw downloadError;
    if (!attribution) throw new Error('The provider did not return a copyright attribution.');
    await db.withTransactionAsync(async () => {
      await db.runAsync('DELETE FROM verses WHERE tr = ?', [version.id]);
      await db.runAsync('DELETE FROM translations WHERE id = ?', [version.id]);
      await db.runAsync('UPDATE verses SET tr = ? WHERE tr = ?', [version.id, stagingId]);
      await db.runAsync(
        'INSERT INTO translations (id, abbr, name, language, attribution, source, loaded_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [
          version.id,
          version.abbr,
          version.name,
          version.language || 'en',
          attribution,
          'downloaded',
          Date.now(),
        ]
      );
    });
  } catch (error) {
    await db.runAsync('DELETE FROM verses WHERE tr = ?', [stagingId]);
    throw error;
  } finally {
    await statement.finalizeAsync();
  }
}

// Make sure a bundled version is loaded into SQLite. Concurrent callers share one job.
const inflight = new Map();

export async function ensureVersion(id, onProgress) {
  const loaded = await loadedVersionIds();
  if (loaded.includes(id)) return;
  let job = inflight.get(id);
  if (!job) {
    const listeners = new Set();
    const promise = seedBundledVersion(id, (p) => listeners.forEach((fn) => fn(p))).finally(() =>
      inflight.delete(id)
    );
    job = { promise, listeners };
    inflight.set(id, job);
  }
  if (onProgress) job.listeners.add(onProgress);
  await job.promise;
}

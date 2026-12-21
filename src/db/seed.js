import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';
import { getDb } from './db';
import { VERSIONS } from '../data/versions';

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

export async function loadedVersionIds() {
  const db = await getDb();
  const rows = await db.getAllAsync('SELECT id FROM translations');
  return rows.map((r) => r.id);
}

export async function listTranslations() {
  const db = await getDb();
  return db.getAllAsync('SELECT id, abbr, name, source FROM translations ORDER BY source, abbr');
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
      'INSERT OR REPLACE INTO translations (id, abbr, name, source, loaded_at) VALUES (?, ?, ?, ?, ?)',
      [meta.id, meta.abbr, meta.name, meta.source, Date.now()]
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
  await insertTranslation({ id, abbr: version.abbr, name: version.name, source: 'bundled' }, books, onProgress);
}

// Import a licensed version (NIV, ESV, ...) from a JSON file the user owns.
export async function importTranslation(json, onProgress) {
  const { id, abbr, name, books } = json || {};
  if (!id || !/^[a-z0-9_-]{2,16}$/.test(id)) throw new Error('"id" must be 2-16 lowercase letters, numbers, - or _.');
  if (!abbr || !name) throw new Error('"abbr" and "name" are required.');
  if (!Array.isArray(books) || books.length !== 66) throw new Error('"books" must contain 66 books, Genesis to Revelation.');
  const ok = books.every((b) => Array.isArray(b) && b.length > 0 && b.every((c) => Array.isArray(c)));
  if (!ok) throw new Error('Each book must be a list of chapters, each chapter a list of verse strings.');
  await insertTranslation({ id, abbr, name, source: 'imported' }, books, onProgress);
}

export async function removeTranslation(id) {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM verses WHERE tr = ?', [id]);
    await db.runAsync('DELETE FROM translations WHERE id = ?', [id]);
  });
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

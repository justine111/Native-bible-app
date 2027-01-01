import { getDb } from './db';
import { ensureVersion } from './seed';
import { getOnlineChapter, hasOfflineDownload, isOnlineVersion } from '../services/onlineBible';

export async function getChapterVerses(tr, book, chapter) {
  const db = await getDb();
  return db.getAllAsync(
    'SELECT verse, text FROM verses WHERE tr = ? AND book = ? AND chapter = ? ORDER BY verse',
    [tr, book, chapter]
  );
}

export async function getTranslationAttribution(tr) {
  const db = await getDb();
  const row = await db.getFirstAsync('SELECT attribution FROM translations WHERE id = ?', [tr]);
  return row ? row.attribution : '';
}

export async function getVerseText(tr, book, chapter, verse) {
  if (isOnlineVersion(tr)) {
    const chapterData = await getOnlineChapter(tr, book, chapter);
    return chapterData.verses.find((item) => item.verse === verse)?.text || '';
  }
  await ensureVersion(tr);
  const db = await getDb();
  const row = await db.getFirstAsync(
    'SELECT text FROM verses WHERE tr = ? AND book = ? AND chapter = ? AND verse = ?',
    [tr, book, chapter, verse]
  );
  return row ? row.text : '';
}

export async function hydrateVerseText(tr, items) {
  return Promise.all(
    items.map(async (item) => {
      if (item.text) return item;
      const text = await getVerseText(tr, item.book, item.chapter, item.verse);
      return { ...item, text };
    })
  );
}

export async function searchVerses(tr, query, scope = 'all', limit = 150) {
  if (isOnlineVersion(tr) && !(await hasOfflineDownload(tr))) return [];
  await ensureVersion(tr);
  const db = await getDb();
  const like = `%${query.trim().replace(/[%_]/g, (m) => `\\${m}`)}%`;
  const range = scope === 'OT' ? 'AND book <= 39' : scope === 'NT' ? 'AND book > 39' : '';
  return db.getAllAsync(
    `SELECT book, chapter, verse, text FROM verses
     WHERE tr = ? ${range} AND text LIKE ? ESCAPE '\\'
     ORDER BY book, chapter, verse LIMIT ?`,
    [tr, like, limit]
  );
}

// ---- highlights ----
export async function getChapterHighlights(book, chapter) {
  const db = await getDb();
  const rows = await db.getAllAsync('SELECT verse, color FROM highlights WHERE book = ? AND chapter = ?', [book, chapter]);
  return Object.fromEntries(rows.map((r) => [r.verse, r.color]));
}

export async function setHighlight(book, chapter, verse, color) {
  const db = await getDb();
  if (!color) {
    await db.runAsync('DELETE FROM highlights WHERE book = ? AND chapter = ? AND verse = ?', [book, chapter, verse]);
  } else {
    await db.runAsync(
      'INSERT OR REPLACE INTO highlights (book, chapter, verse, color) VALUES (?, ?, ?, ?)',
      [book, chapter, verse, color]
    );
  }
}

export async function listHighlights(tr) {
  const db = await getDb();
  return db.getAllAsync(
    `SELECT h.book, h.chapter, h.verse, h.color, v.text
     FROM highlights h LEFT JOIN verses v
       ON v.tr = ? AND v.book = h.book AND v.chapter = h.chapter AND v.verse = h.verse
     ORDER BY h.book, h.chapter, h.verse`,
    [tr]
  );
}

// ---- bookmarks ----
export async function getChapterBookmarks(book, chapter) {
  const db = await getDb();
  const rows = await db.getAllAsync('SELECT verse FROM bookmarks WHERE book = ? AND chapter = ?', [book, chapter]);
  return new Set(rows.map((r) => r.verse));
}

export async function toggleBookmark(book, chapter, verse) {
  const db = await getDb();
  const hit = await db.getFirstAsync(
    'SELECT id FROM bookmarks WHERE book = ? AND chapter = ? AND verse = ?',
    [book, chapter, verse]
  );
  if (hit) {
    await db.runAsync('DELETE FROM bookmarks WHERE id = ?', [hit.id]);
    return false;
  }
  await db.runAsync('INSERT INTO bookmarks (book, chapter, verse, created_at) VALUES (?, ?, ?, ?)', [
    book,
    chapter,
    verse,
    Date.now(),
  ]);
  return true;
}

export async function listBookmarks(tr) {
  const db = await getDb();
  return db.getAllAsync(
    `SELECT b.id, b.book, b.chapter, b.verse, b.created_at, v.text
     FROM bookmarks b LEFT JOIN verses v
       ON v.tr = ? AND v.book = b.book AND v.chapter = b.chapter AND v.verse = b.verse
     ORDER BY b.created_at DESC`,
    [tr]
  );
}

// ---- notes (verse-linked or freeform) ----
export async function getChapterNoteVerses(book, chapter) {
  const db = await getDb();
  const rows = await db.getAllAsync(
    'SELECT DISTINCT verse FROM notes WHERE book = ? AND chapter = ? AND verse IS NOT NULL',
    [book, chapter]
  );
  return new Set(rows.map((r) => r.verse));
}

export async function listNotes() {
  const db = await getDb();
  const rows = await db.getAllAsync('SELECT * FROM notes ORDER BY pinned DESC, updated_at DESC');
  return rows.map((row) => ({ ...row, images: parseNoteImages(row.images) }));
}

export async function getNote(id) {
  const db = await getDb();
  const row = await db.getFirstAsync('SELECT * FROM notes WHERE id = ?', [id]);
  return row ? { ...row, images: parseNoteImages(row.images) } : null;
}

// tags: comma separated string, pinned: 0 | 1, color: a highlight color id or ''.
export async function saveNote({ id, title, body, book, chapter, verse, endVerse, tags, pinned, color, images, speaker }) {
  const db = await getDb();
  const now = Date.now();
  const serializedImages = JSON.stringify(Array.isArray(images) ? images : []);
  if (id) {
    await db.runAsync(
      'UPDATE notes SET title = ?, body = ?, book = ?, chapter = ?, verse = ?, end_verse = ?, tags = ?, pinned = ?, color = ?, images = ?, speaker = ?, updated_at = ? WHERE id = ?',
      [title || '', body || '', book ?? null, chapter ?? null, verse ?? null, endVerse ?? null, tags || '', pinned ? 1 : 0, color || '', serializedImages, speaker || '', now, id]
    );
    return id;
  }
  const res = await db.runAsync(
    'INSERT INTO notes (title, body, book, chapter, verse, end_verse, tags, pinned, color, images, speaker, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [title || '', body || '', book ?? null, chapter ?? null, verse ?? null, endVerse ?? null, tags || '', pinned ? 1 : 0, color || '', serializedImages, speaker || '', now, now]
  );
  return res.lastInsertRowId;
}

export async function getReferencePassage(tr, reference) {
  let verses;
  if (isOnlineVersion(tr)) {
    const result = await getOnlineChapter(tr, reference.book, reference.chapter);
    verses = result.verses;
  } else {
    await ensureVersion(tr);
    const db = await getDb();
    verses = await db.getAllAsync(
      'SELECT verse, text FROM verses WHERE tr = ? AND book = ? AND chapter = ? ORDER BY verse',
      [tr, reference.book, reference.chapter]
    );
  }

  const firstVerse = verses[0]?.verse;
  const lastVerse = verses[verses.length - 1]?.verse;
  const start = reference.verse ?? firstVerse;
  const end = reference.endVerse ?? (reference.verse == null ? lastVerse : start);
  if (
    !Number.isInteger(start) ||
    !Number.isInteger(end) ||
    start < firstVerse ||
    end > lastVerse ||
    end < start
  ) {
    throw new Error('That passage is outside the available chapter verses.');
  }
  const selected = verses.filter((item) => item.verse >= start && item.verse <= end);
  if (
    !selected.length ||
    !verses.some((item) => item.verse === start) ||
    (reference.endVerse != null && !verses.some((item) => item.verse === end))
  ) {
    throw new Error('No verses were found for that passage.');
  }
  return {
    book: reference.book,
    chapter: reference.chapter,
    verse: reference.verse,
    endVerse: reference.endVerse,
    verses: selected,
    text: selected.map((item) => `${item.verse} ${item.text}`).join('\n'),
  };
}

function parseNoteImages(value) {
  if (Array.isArray(value)) return value;
  if (value == null || value === '') return [];
  try {
    const parsed = JSON.parse(value);
    if (!Array.isArray(parsed)) throw new Error('Stored note images must be an array.');
    return parsed;
  } catch (error) {
    throw new Error(`Could not read note image attachments: ${error.message || error}`);
  }
}

export async function deleteNote(id) {
  const db = await getDb();
  await db.runAsync('DELETE FROM notes WHERE id = ?', [id]);
}

// ---- story videos chosen in the app ----
export async function getStoryVideo(storyId) {
  const db = await getDb();
  const row = await db.getFirstAsync('SELECT source FROM story_videos WHERE story_id = ?', [storyId]);
  return row ? row.source : null;
}

export async function setStoryVideo(storyId, source) {
  const db = await getDb();
  if (!source) await db.runAsync('DELETE FROM story_videos WHERE story_id = ?', [storyId]);
  else await db.runAsync('INSERT OR REPLACE INTO story_videos (story_id, source) VALUES (?, ?)', [storyId, source]);
}

// ---- verse memorization ----
export async function getMemorizedVerses(book, chapter) {
  const db = await getDb();
  const rows = await db.getAllAsync(
    'SELECT verse FROM memorized_verses WHERE book = ? AND chapter = ?',
    [book, chapter]
  );
  return new Set(rows.map((row) => row.verse));
}

export async function toggleMemorizedVerse(book, chapter, verse) {
  const db = await getDb();
  const existing = await db.getFirstAsync(
    'SELECT verse FROM memorized_verses WHERE book = ? AND chapter = ? AND verse = ?',
    [book, chapter, verse]
  );
  if (existing) {
    await db.runAsync(
      'DELETE FROM memorized_verses WHERE book = ? AND chapter = ? AND verse = ?',
      [book, chapter, verse]
    );
    return false;
  }
  const now = Date.now();
  await db.runAsync(
    'INSERT INTO memorized_verses (book, chapter, verse, next_review_at, created_at) VALUES (?, ?, ?, ?, ?)',
    [book, chapter, verse, now, now]
  );
  return true;
}

export async function listDueMemorizedVerses(tr, now = Date.now()) {
  const db = await getDb();
  return db.getAllAsync(
    `SELECT m.book, m.chapter, m.verse, m.next_review_at, m.interval_days, m.repetitions, v.text
     FROM memorized_verses m
     LEFT JOIN verses v
       ON v.tr = ? AND v.book = m.book AND v.chapter = m.chapter AND v.verse = m.verse
     WHERE m.next_review_at <= ?
     ORDER BY m.next_review_at, m.created_at`,
    [tr, now]
  );
}

export async function listMemorizedVerses(tr) {
  const db = await getDb();
  return db.getAllAsync(
    `SELECT m.book, m.chapter, m.verse, m.next_review_at, m.interval_days, m.repetitions, v.text
     FROM memorized_verses m
     LEFT JOIN verses v
       ON v.tr = ? AND v.book = m.book AND v.chapter = m.chapter AND v.verse = m.verse
     ORDER BY m.next_review_at, m.created_at`,
    [tr]
  );
}

export async function recordMemoryReview(book, chapter, verse, recalled) {
  const db = await getDb();
  const row = await db.getFirstAsync(
    'SELECT interval_days, repetitions FROM memorized_verses WHERE book = ? AND chapter = ? AND verse = ?',
    [book, chapter, verse]
  );
  if (!row) throw new Error('Memory verse was removed before its review could be saved.');
  const intervalDays = recalled
    ? row.repetitions === 0
      ? 1
      : row.repetitions === 1
        ? 3
        : Math.min(180, Math.round(row.interval_days * 2.2))
    : 0;
  const repetitions = recalled ? row.repetitions + 1 : 0;
  const nextReviewAt = Date.now() + (recalled ? intervalDays : 1) * 24 * 60 * 60 * 1000;
  await db.runAsync(
    'UPDATE memorized_verses SET next_review_at = ?, interval_days = ?, repetitions = ? WHERE book = ? AND chapter = ? AND verse = ?',
    [nextReviewAt, intervalDays, repetitions, book, chapter, verse]
  );
}

export async function getReadingPlanState() {
  const db = await getDb();
  return db.getFirstAsync('SELECT duration_days, started_at FROM reading_plan_state WHERE id = 1');
}

export async function startReadingPlan(durationDays) {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM reading_plan_done');
    await db.runAsync(
      'INSERT OR REPLACE INTO reading_plan_state (id, duration_days, started_at) VALUES (1, ?, ?)',
      [durationDays, Date.now()]
    );
  });
}

export async function listCompletedPlanChapters() {
  const db = await getDb();
  return db.getAllAsync('SELECT book, chapter FROM reading_plan_done');
}

export async function listCompletedPlanActivity() {
  const db = await getDb();
  return db.getAllAsync('SELECT book, chapter, completed_at FROM reading_plan_done');
}

export async function setPlanChapterCompleted(book, chapter, completed) {
  const db = await getDb();
  if (completed) {
    await db.runAsync(
      'INSERT OR IGNORE INTO reading_plan_done (book, chapter, completed_at) VALUES (?, ?, ?)',
      [book, chapter, Date.now()]
    );
  } else {
    await db.runAsync(
      'DELETE FROM reading_plan_done WHERE book = ? AND chapter = ?',
      [book, chapter]
    );
  }
}

export async function getUserBackupData() {
  const db = await getDb();
  const [notes, bookmarks, highlights, memorizedVerses, plan, completedPlanChapters, crossReferences, storyVideos] = await Promise.all([
    db.getAllAsync('SELECT * FROM notes ORDER BY updated_at DESC'),
    db.getAllAsync('SELECT * FROM bookmarks ORDER BY created_at DESC'),
    db.getAllAsync('SELECT * FROM highlights ORDER BY book, chapter, verse'),
    db.getAllAsync('SELECT * FROM memorized_verses ORDER BY book, chapter, verse'),
    getReadingPlanState(),
    listCompletedPlanChapters(),
    db.getAllAsync('SELECT * FROM cross_references ORDER BY source_book, source_chapter, source_verse'),
    db.getAllAsync('SELECT story_id, source FROM story_videos ORDER BY story_id'),
  ]);
  return {
    exportedAt: new Date().toISOString(),
    notes,
    bookmarks,
    highlights,
    memorizedVerses,
    plan,
    completedPlanChapters,
    crossReferences,
    storyVideos,
  };
}

export async function getVerseCrossReferences(book, chapter, verse, tr) {
  const db = await getDb();
  return db.getAllAsync(
    `SELECT r.target_book AS book, r.target_chapter AS chapter, r.target_verse AS verse, r.note, r.attribution, v.text
     FROM cross_references r
     LEFT JOIN verses v
       ON v.tr = ? AND v.book = r.target_book AND v.chapter = r.target_chapter AND v.verse = r.target_verse
     WHERE r.source_book = ? AND r.source_chapter = ? AND r.source_verse = ?
     ORDER BY r.target_book, r.target_chapter, r.target_verse`,
    [tr, book, chapter, verse]
  );
}

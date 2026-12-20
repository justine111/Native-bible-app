import { getDb } from './db';

export async function getChapterVerses(tr, book, chapter) {
  const db = await getDb();
  return db.getAllAsync(
    'SELECT verse, text FROM verses WHERE tr = ? AND book = ? AND chapter = ? ORDER BY verse',
    [tr, book, chapter]
  );
}

export async function getVerseText(tr, book, chapter, verse) {
  const db = await getDb();
  const row = await db.getFirstAsync(
    'SELECT text FROM verses WHERE tr = ? AND book = ? AND chapter = ? AND verse = ?',
    [tr, book, chapter, verse]
  );
  return row ? row.text : '';
}

export async function searchVerses(tr, query, scope = 'all', limit = 150) {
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
  return db.getAllAsync('SELECT * FROM notes ORDER BY updated_at DESC');
}

export async function saveNote({ id, title, body, book, chapter, verse }) {
  const db = await getDb();
  const now = Date.now();
  if (id) {
    await db.runAsync(
      'UPDATE notes SET title = ?, body = ?, book = ?, chapter = ?, verse = ?, updated_at = ? WHERE id = ?',
      [title || '', body || '', book ?? null, chapter ?? null, verse ?? null, now, id]
    );
    return id;
  }
  const res = await db.runAsync(
    'INSERT INTO notes (title, body, book, chapter, verse, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [title || '', body || '', book ?? null, chapter ?? null, verse ?? null, now, now]
  );
  return res.lastInsertRowId;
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

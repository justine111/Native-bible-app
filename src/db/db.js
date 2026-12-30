import * as SQLite from 'expo-sqlite';

let dbPromise = null;

const SCHEMA = `
PRAGMA journal_mode = WAL;

CREATE TABLE IF NOT EXISTS translations (
  id TEXT PRIMARY KEY NOT NULL,
  abbr TEXT NOT NULL,
  name TEXT NOT NULL,
  language TEXT NOT NULL DEFAULT 'en',
  attribution TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT 'bundled',
  loaded_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS verses (
  tr TEXT NOT NULL,
  book INTEGER NOT NULL,
  chapter INTEGER NOT NULL,
  verse INTEGER NOT NULL,
  text TEXT NOT NULL,
  PRIMARY KEY (tr, book, chapter, verse)
) WITHOUT ROWID;

CREATE TABLE IF NOT EXISTS highlights (
  book INTEGER NOT NULL,
  chapter INTEGER NOT NULL,
  verse INTEGER NOT NULL,
  color TEXT NOT NULL,
  PRIMARY KEY (book, chapter, verse)
);

CREATE TABLE IF NOT EXISTS bookmarks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  book INTEGER NOT NULL,
  chapter INTEGER NOT NULL,
  verse INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  UNIQUE (book, chapter, verse)
);

CREATE TABLE IF NOT EXISTS notes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  book INTEGER,
  chapter INTEGER,
  verse INTEGER,
  images TEXT NOT NULL DEFAULT '[]',
  speaker TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_notes_ref ON notes (book, chapter, verse);

CREATE TABLE IF NOT EXISTS story_videos (
  story_id TEXT PRIMARY KEY NOT NULL,
  source TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS memorized_verses (
  book INTEGER NOT NULL,
  chapter INTEGER NOT NULL,
  verse INTEGER NOT NULL,
  next_review_at INTEGER NOT NULL,
  interval_days INTEGER NOT NULL DEFAULT 0,
  repetitions INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (book, chapter, verse)
) WITHOUT ROWID;

CREATE TABLE IF NOT EXISTS reading_plan_state (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  duration_days INTEGER NOT NULL,
  started_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS reading_plan_done (
  book INTEGER NOT NULL,
  chapter INTEGER NOT NULL,
  completed_at INTEGER NOT NULL,
  PRIMARY KEY (book, chapter)
) WITHOUT ROWID;

CREATE TABLE IF NOT EXISTS cross_references (
  source_book INTEGER NOT NULL,
  source_chapter INTEGER NOT NULL,
  source_verse INTEGER NOT NULL,
  target_book INTEGER NOT NULL,
  target_chapter INTEGER NOT NULL,
  target_verse INTEGER NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  attribution TEXT NOT NULL DEFAULT '',
  UNIQUE (source_book, source_chapter, source_verse, target_book, target_chapter, target_verse)
);

CREATE INDEX IF NOT EXISTS idx_cross_references_source
  ON cross_references (source_book, source_chapter, source_verse);
`;

export function getDb() {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync('bible.db');
      await db.execAsync(SCHEMA);
      const columns = await db.getAllAsync('PRAGMA table_info(translations)');
      if (!columns.some((column) => column.name === 'language')) {
        await db.execAsync("ALTER TABLE translations ADD COLUMN language TEXT NOT NULL DEFAULT 'en'");
      }
      if (!columns.some((column) => column.name === 'attribution')) {
        await db.execAsync("ALTER TABLE translations ADD COLUMN attribution TEXT NOT NULL DEFAULT ''");
      }
      const noteColumns = await db.getAllAsync('PRAGMA table_info(notes)');
      if (!noteColumns.some((column) => column.name === 'tags')) {
        await db.execAsync("ALTER TABLE notes ADD COLUMN tags TEXT NOT NULL DEFAULT ''");
      }
      if (!noteColumns.some((column) => column.name === 'pinned')) {
        await db.execAsync('ALTER TABLE notes ADD COLUMN pinned INTEGER NOT NULL DEFAULT 0');
      }
      if (!noteColumns.some((column) => column.name === 'color')) {
        await db.execAsync("ALTER TABLE notes ADD COLUMN color TEXT NOT NULL DEFAULT ''");
      }
      if (!noteColumns.some((column) => column.name === 'images')) {
        await db.execAsync("ALTER TABLE notes ADD COLUMN images TEXT NOT NULL DEFAULT '[]'");
      }
      if (!noteColumns.some((column) => column.name === 'speaker')) {
        await db.execAsync("ALTER TABLE notes ADD COLUMN speaker TEXT NOT NULL DEFAULT ''");
      }
      return db;
    })();
  }
  return dbPromise;
}

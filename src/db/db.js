import * as SQLite from 'expo-sqlite';

let dbPromise = null;

const SCHEMA = `
PRAGMA journal_mode = WAL;

CREATE TABLE IF NOT EXISTS translations (
  id TEXT PRIMARY KEY NOT NULL,
  abbr TEXT NOT NULL,
  name TEXT NOT NULL,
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
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_notes_ref ON notes (book, chapter, verse);

CREATE TABLE IF NOT EXISTS story_videos (
  story_id TEXT PRIMARY KEY NOT NULL,
  source TEXT NOT NULL
);
`;

export function getDb() {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync('bible.db');
      await db.execAsync(SCHEMA);
      return db;
    })();
  }
  return dbPromise;
}

const MIGRATIONS = [
  {
    version: 1,
    name: 'initial-schema',
    async up(db) {
      await db.execAsync(`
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
          tags TEXT NOT NULL DEFAULT '',
          pinned INTEGER NOT NULL DEFAULT 0,
          color TEXT NOT NULL DEFAULT '',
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
          UNIQUE (
            source_book,
            source_chapter,
            source_verse,
            target_book,
            target_chapter,
            target_verse
          )
        );

        CREATE INDEX IF NOT EXISTS idx_cross_references_source
          ON cross_references (source_book, source_chapter, source_verse);
      `);
    },
  },
  {
    version: 2,
    name: 'add-note-and-translation-columns',
    async up(db) {
      await ensureColumns(db, 'translations', [
        ["language", "TEXT NOT NULL DEFAULT 'en'"],
        ["attribution", "TEXT NOT NULL DEFAULT ''"],
      ]);
      await ensureColumns(db, 'notes', [
        ["tags", "TEXT NOT NULL DEFAULT ''"],
        ['pinned', 'INTEGER NOT NULL DEFAULT 0'],
        ["color", "TEXT NOT NULL DEFAULT ''"],
      ]);
    },
  },
  {
    version: 3,
    name: 'add-query-indexes',
    async up(db) {
      await db.execAsync(`
        CREATE INDEX IF NOT EXISTS idx_notes_pinned_updated
          ON notes (pinned DESC, updated_at DESC);
        CREATE INDEX IF NOT EXISTS idx_memorized_due
          ON memorized_verses (next_review_at, created_at);
        CREATE INDEX IF NOT EXISTS idx_bookmarks_created
          ON bookmarks (created_at DESC);
      `);
    },
  },
  {
    version: 4,
    name: 'add-note-images-and-speaker',
    async up(db) {
      await ensureColumns(db, 'notes', [
        ["images", "TEXT NOT NULL DEFAULT '[]'"],
        ["speaker", "TEXT NOT NULL DEFAULT ''"],
      ]);
    },
  },
  {
    version: 5,
    name: 'add-note-passage-end-verse',
    async up(db) {
      await ensureColumns(db, 'notes', [
        ['end_verse', 'INTEGER'],
      ]);
    },
  },
];

async function ensureColumns(db, table, columns) {
  const rows = await db.getAllAsync(`PRAGMA table_info(${table})`);
  const names = new Set(rows.map((row) => row.name));
  for (const [name, definition] of columns) {
    if (!names.has(name)) {
      await db.execAsync(`ALTER TABLE ${table} ADD COLUMN ${name} ${definition}`);
    }
  }
}

export async function runMigrations(db) {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      applied_at INTEGER NOT NULL
    );
  `);

  const applied = await db.getAllAsync(
    'SELECT version FROM schema_migrations ORDER BY version'
  );
  const appliedVersions = new Set(applied.map((row) => row.version));

  for (const migration of MIGRATIONS) {
    if (appliedVersions.has(migration.version)) continue;
    await db.withTransactionAsync(async () => {
      await migration.up(db);
      await db.runAsync(
        'INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)',
        [migration.version, migration.name, Date.now()]
      );
    });
  }
}

import "server-only";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";

// SQLite file holding accounts, sessions and each user's library.
// Override the location with DATABASE_PATH (e.g. a mounted volume in production).
const DB_PATH = process.env.DATABASE_PATH || path.join(process.cwd(), "data", "garland.db");

// Each entry upgrades the schema by one version. Only ever append.
const MIGRATIONS = [
  /* sql */ `
  CREATE TABLE users (
    id            INTEGER PRIMARY KEY,
    username      TEXT    NOT NULL UNIQUE COLLATE NOCASE,
    email         TEXT    NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT    NOT NULL,
    created_at    INTEGER NOT NULL
  );

  -- id is the SHA-256 of the cookie token, so a leaked database can't be used to log in.
  CREATE TABLE sessions (
    id         TEXT    PRIMARY KEY,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
  );
  CREATE INDEX sessions_user ON sessions(user_id);

  -- Snapshot of TMDB fields needed to render library pages without calling TMDB.
  CREATE TABLE movies (
    id           INTEGER PRIMARY KEY,
    title        TEXT    NOT NULL,
    poster_path  TEXT,
    release_date TEXT,
    vote_average REAL    NOT NULL DEFAULT 0,
    vote_count   INTEGER NOT NULL DEFAULT 0,
    runtime      INTEGER,
    updated_at   INTEGER NOT NULL
  );

  CREATE TABLE library (
    user_id  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    movie_id INTEGER NOT NULL REFERENCES movies(id),
    shelf    TEXT    NOT NULL CHECK (shelf IN ('watchlist', 'favorites', 'watched')),
    added_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, shelf, movie_id)
  );

  CREATE TABLE ratings (
    user_id  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    movie_id INTEGER NOT NULL REFERENCES movies(id),
    rating   INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 10),
    rated_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, movie_id)
  );

  CREATE TABLE lists (
    id          INTEGER PRIMARY KEY,
    user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name        TEXT    NOT NULL,
    description TEXT    NOT NULL DEFAULT '',
    created_at  INTEGER NOT NULL,
    updated_at  INTEGER NOT NULL
  );
  CREATE INDEX lists_user ON lists(user_id);

  CREATE TABLE list_items (
    list_id  INTEGER NOT NULL REFERENCES lists(id) ON DELETE CASCADE,
    movie_id INTEGER NOT NULL REFERENCES movies(id),
    added_at INTEGER NOT NULL,
    PRIMARY KEY (list_id, movie_id)
  );
  `,

  // v2: reviews on ratings; sign-in providers (only TMDB is offered now; the
  // CHECK below still allows the others, which is harmless).
  // Accounts created through a provider may have no password or email, so
  // users is rebuilt with those columns nullable (SQLite can't drop NOT NULL;
  // this is its documented table-rebuild procedure, run with foreign keys off).
  /* sql */ `
  CREATE TABLE users_new (
    id            INTEGER PRIMARY KEY,
    username      TEXT    NOT NULL UNIQUE COLLATE NOCASE,
    email         TEXT    UNIQUE COLLATE NOCASE,
    password_hash TEXT,
    created_at    INTEGER NOT NULL
  );
  INSERT INTO users_new (id, username, email, password_hash, created_at)
    SELECT id, username, email, password_hash, created_at FROM users;
  DROP TABLE users;
  ALTER TABLE users_new RENAME TO users;

  ALTER TABLE ratings ADD COLUMN review TEXT NOT NULL DEFAULT '';
  ALTER TABLE ratings ADD COLUMN review_updated_at INTEGER;

  CREATE TABLE user_identities (
    provider         TEXT    NOT NULL CHECK (provider IN ('google', 'apple', 'tmdb')),
    provider_user_id TEXT    NOT NULL,
    user_id          INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    email            TEXT,
    display_name     TEXT,
    created_at       INTEGER NOT NULL,
    PRIMARY KEY (provider, provider_user_id),
    UNIQUE (user_id, provider)
  );
  `,

  // v3: profile picture, country, and taste preferences.
  /* sql */ `
  ALTER TABLE users ADD COLUMN country TEXT;

  -- Cropped, re-encoded 256x256 image; kept out of users so user reads stay small.
  CREATE TABLE avatars (
    user_id    INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    image      BLOB    NOT NULL,
    mime       TEXT    NOT NULL CHECK (mime IN ('image/webp', 'image/jpeg', 'image/png')),
    updated_at INTEGER NOT NULL
  );

  -- JSON arrays: TMDB genre ids, decade keys, ISO 639-1 language codes.
  CREATE TABLE preferences (
    user_id      INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    genres       TEXT    NOT NULL DEFAULT '[]',
    decades      TEXT    NOT NULL DEFAULT '[]',
    languages    TEXT    NOT NULL DEFAULT '[]',
    completed_at INTEGER,
    skipped_at   INTEGER,
    updated_at   INTEGER NOT NULL
  );
  `,
];

/** Applies pending migrations. Each runs in a transaction with foreign keys off
 *  (needed for table rebuilds), then foreign keys are checked before commit. */
function migrate(db: DatabaseSync) {
  const { user_version } = db.prepare("PRAGMA user_version").get() as { user_version: number };
  for (let v = user_version; v < MIGRATIONS.length; v++) {
    db.exec("PRAGMA foreign_keys = OFF");
    db.exec("BEGIN");
    try {
      db.exec(MIGRATIONS[v]);
      const broken = db.prepare("PRAGMA foreign_key_check").all();
      if (broken.length > 0) throw new Error(`Migration ${v + 1} broke foreign keys`);
      db.exec(`PRAGMA user_version = ${v + 1}`);
      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    } finally {
      db.exec("PRAGMA foreign_keys = ON");
    }
  }
}

function open() {
  mkdirSync(path.dirname(DB_PATH), { recursive: true });
  const db = new DatabaseSync(DB_PATH);
  db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;");
  migrate(db);
  return db;
}

// One connection per server process; survives dev hot reloads.
const globalForDb = globalThis as unknown as { garlandDb?: DatabaseSync; garlandDbVersion?: number };

function conn() {
  const db = (globalForDb.garlandDb ??= open());
  // After a hot reload adds a migration, apply it to the existing connection.
  if (globalForDb.garlandDbVersion !== MIGRATIONS.length) {
    migrate(db);
    globalForDb.garlandDbVersion = MIGRATIONS.length;
  }
  return db;
}

// node:sqlite returns null-prototype rows; copy them into plain objects so
// they can be passed to client components.
function plain<T>(row: unknown): T {
  return { ...(row as object) } as T;
}

export function get<T>(sql: string, ...params: SQLInputValue[]): T | undefined {
  const row = conn().prepare(sql).get(...params);
  return row ? plain<T>(row) : undefined;
}

export function all<T>(sql: string, ...params: SQLInputValue[]): T[] {
  return conn()
    .prepare(sql)
    .all(...params)
    .map((row) => plain<T>(row));
}

export function run(sql: string, ...params: SQLInputValue[]) {
  return conn().prepare(sql).run(...params);
}

/** Runs `fn` in a transaction, rolling back if it throws. */
export function transaction<T>(fn: () => T): T {
  const db = conn();
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

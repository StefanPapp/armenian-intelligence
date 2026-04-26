import Database from "better-sqlite3";
import { mkdirSync } from "fs";
import path from "path";

export function createDb(dbPath: string): Database.Database {
  if (dbPath !== ":memory:") {
    mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const db = new Database(dbPath);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  initSchema(db);
  return db;
}

function initSchema(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS entities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      category TEXT NOT NULL,
      role TEXT,
      relevance TEXT,
      tags TEXT,
      tracking TEXT,
      website TEXT,
      notes TEXT,
      last_verified TEXT
    );

    CREATE TABLE IF NOT EXISTS affiliated_people (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entity_id INTEGER NOT NULL REFERENCES entities(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      title TEXT,
      bio TEXT,
      linkedin_url TEXT
    );
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS undo_log (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      action_type TEXT NOT NULL,
      payload TEXT NOT NULL
    );
  `);

  // Migrate existing databases that lack the new columns
  const cols = db
    .prepare("PRAGMA table_info(affiliated_people)")
    .all() as { name: string }[];
  const colNames = new Set(cols.map((c) => c.name));
  if (!colNames.has("title")) {
    db.exec("ALTER TABLE affiliated_people ADD COLUMN title TEXT");
  }
  if (!colNames.has("bio")) {
    db.exec("ALTER TABLE affiliated_people ADD COLUMN bio TEXT");
  }
  if (!colNames.has("linkedin_url")) {
    db.exec("ALTER TABLE affiliated_people ADD COLUMN linkedin_url TEXT");
  }
}

let _db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (!_db) {
    const dbPath = path.join(process.cwd(), "db", "ecosystem.db");
    _db = createDb(dbPath);
  }
  return _db;
}

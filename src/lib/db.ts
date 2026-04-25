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
      name TEXT NOT NULL
    );
  `);
}

let _db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (!_db) {
    const dbPath = path.join(process.cwd(), "db", "ecosystem.db");
    _db = createDb(dbPath);
  }
  return _db;
}

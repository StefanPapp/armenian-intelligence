// src/lib/mutations.ts
import type Database from "better-sqlite3";
import type { NewEntityInput } from "./types";

export function insertEntity(
  db: Database.Database,
  data: NewEntityInput
): { entityId: number } | { error: string } {
  const existing = db
    .prepare("SELECT id FROM entities WHERE name = ?")
    .get(data.name);

  if (existing) {
    return { error: `Entity "${data.name}" already exists` };
  }

  const today = new Date().toISOString().split("T")[0];

  const insertEntityStmt = db.prepare(`
    INSERT INTO entities (name, category, role, relevance, tags, tracking, website, notes, last_verified)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertPersonStmt = db.prepare(
    "INSERT INTO affiliated_people (entity_id, name) VALUES (?, ?)"
  );

  const entityId = db.transaction(() => {
    const info = insertEntityStmt.run(
      data.name,
      data.category,
      data.role ?? null,
      data.relevance ?? "Medium",
      JSON.stringify(data.tags ?? []),
      "Active",
      data.website ?? null,
      data.notes ?? null,
      today
    );

    const id = Number(info.lastInsertRowid);

    for (const person of data.affiliatedPeople ?? []) {
      insertPersonStmt.run(id, person);
    }

    return id;
  })();

  return { entityId };
}

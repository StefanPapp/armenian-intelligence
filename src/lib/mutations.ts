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

export function deleteEntity(
  db: Database.Database,
  name: string
): { success: true } | { error: string } {
  const entity = db
    .prepare("SELECT id FROM entities WHERE name = ?")
    .get(name) as { id: number } | undefined;

  if (!entity) {
    return { error: `Entity "${name}" not found` };
  }

  db.transaction(() => {
    db.prepare("DELETE FROM affiliated_people WHERE entity_id = ?").run(
      entity.id
    );
    db.prepare("DELETE FROM entities WHERE id = ?").run(entity.id);
  })();

  return { success: true };
}

export function updateEntity(
  db: Database.Database,
  name: string,
  updates: {
    category?: string;
    role?: string;
    relevance?: string;
    tags?: string[];
    website?: string;
    notes?: string;
    tracking?: string;
  }
): { success: true } | { error: string } {
  const entity = db
    .prepare("SELECT id FROM entities WHERE name = ?")
    .get(name) as { id: number } | undefined;

  if (!entity) {
    return { error: `Entity "${name}" not found` };
  }

  const setClauses: string[] = [];
  const values: any[] = [];

  if (updates.category !== undefined) {
    setClauses.push("category = ?");
    values.push(updates.category);
  }
  if (updates.role !== undefined) {
    setClauses.push("role = ?");
    values.push(updates.role);
  }
  if (updates.relevance !== undefined) {
    setClauses.push("relevance = ?");
    values.push(updates.relevance);
  }
  if (updates.tags !== undefined) {
    setClauses.push("tags = ?");
    values.push(JSON.stringify(updates.tags));
  }
  if (updates.website !== undefined) {
    setClauses.push("website = ?");
    values.push(updates.website);
  }
  if (updates.notes !== undefined) {
    setClauses.push("notes = ?");
    values.push(updates.notes);
  }
  if (updates.tracking !== undefined) {
    setClauses.push("tracking = ?");
    values.push(updates.tracking);
  }

  if (setClauses.length === 0) {
    return { error: "No fields to update" };
  }

  setClauses.push("last_verified = ?");
  values.push(new Date().toISOString().split("T")[0]);
  values.push(entity.id);

  db.prepare(
    `UPDATE entities SET ${setClauses.join(", ")} WHERE id = ?`
  ).run(...values);

  return { success: true };
}

export function addPersonToEntity(
  db: Database.Database,
  entityName: string,
  personName: string
): { personId: number } | { error: string } {
  const entity = db
    .prepare("SELECT id FROM entities WHERE name = ?")
    .get(entityName) as { id: number } | undefined;

  if (!entity) {
    return { error: `Entity "${entityName}" not found` };
  }

  const existing = db
    .prepare(
      "SELECT id FROM affiliated_people WHERE entity_id = ? AND name = ?"
    )
    .get(entity.id, personName) as { id: number } | undefined;

  if (existing) {
    return { error: `"${personName}" is already affiliated with "${entityName}"` };
  }

  const info = db
    .prepare("INSERT INTO affiliated_people (entity_id, name) VALUES (?, ?)")
    .run(entity.id, personName);

  return { personId: Number(info.lastInsertRowid) };
}

export function renameEntity(
  db: Database.Database,
  oldName: string,
  newName: string
): { success: true } | { error: string } {
  const entity = db
    .prepare("SELECT id FROM entities WHERE name = ?")
    .get(oldName) as { id: number } | undefined;

  if (!entity) {
    return { error: `Entity "${oldName}" not found` };
  }

  const conflict = db
    .prepare("SELECT id FROM entities WHERE name = ?")
    .get(newName);

  if (conflict) {
    return { error: `Entity "${newName}" already exists` };
  }

  db.prepare("UPDATE entities SET name = ? WHERE id = ?").run(
    newName,
    entity.id
  );
  return { success: true };
}

export function renamePerson(
  db: Database.Database,
  entityName: string,
  oldPersonName: string,
  newPersonName: string
): { success: true } | { error: string } {
  const entity = db
    .prepare("SELECT id FROM entities WHERE name = ?")
    .get(entityName) as { id: number } | undefined;

  if (!entity) {
    return { error: `Entity "${entityName}" not found` };
  }

  const person = db
    .prepare(
      "SELECT id FROM affiliated_people WHERE entity_id = ? AND name = ?"
    )
    .get(entity.id, oldPersonName) as { id: number } | undefined;

  if (!person) {
    return { error: `"${oldPersonName}" not found in "${entityName}"` };
  }

  db.prepare("UPDATE affiliated_people SET name = ? WHERE id = ?").run(
    newPersonName,
    person.id
  );
  return { success: true };
}

export function removePersonFromEntity(
  db: Database.Database,
  entityName: string,
  personName: string
): { success: true } | { error: string } {
  const entity = db
    .prepare("SELECT id FROM entities WHERE name = ?")
    .get(entityName) as { id: number } | undefined;

  if (!entity) {
    return { error: `Entity "${entityName}" not found` };
  }

  const person = db
    .prepare(
      "SELECT id FROM affiliated_people WHERE entity_id = ? AND name = ?"
    )
    .get(entity.id, personName) as { id: number } | undefined;

  if (!person) {
    return { error: `"${personName}" not found in "${entityName}"` };
  }

  db.prepare("DELETE FROM affiliated_people WHERE id = ?").run(person.id);
  return { success: true };
}

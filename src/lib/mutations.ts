// src/lib/mutations.ts
import type Database from "better-sqlite3";
import type { NewEntityInput } from "./types";

interface UndoAction {
  type: string;
  payload: any;
  description: string;
}

function saveUndo(db: Database.Database, action: UndoAction): void {
  db.prepare(
    "INSERT OR REPLACE INTO undo_log (id, action_type, payload) VALUES (1, ?, ?)"
  ).run(action.type, JSON.stringify({ ...action.payload, _desc: action.description }));
}

export function undoLastAction(
  db: Database.Database
): { success: true; message: string } | { error: string } {
  const row = db
    .prepare("SELECT action_type, payload FROM undo_log WHERE id = 1")
    .get() as { action_type: string; payload: string } | undefined;

  if (!row) {
    return { error: "Nothing to undo" };
  }

  const data = JSON.parse(row.payload);
  const desc = data._desc as string;

  switch (row.action_type) {
    case "undo_delete_entity": {
      // Re-insert the deleted entity
      const info = db
        .prepare(
          `INSERT INTO entities (name, category, role, relevance, tags, tracking, website, notes, last_verified)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          data.name, data.category, data.role, data.relevance,
          data.tags, data.tracking, data.website, data.notes, data.last_verified
        );
      const entityId = Number(info.lastInsertRowid);
      for (const p of data.people ?? []) {
        db.prepare(
          "INSERT INTO affiliated_people (entity_id, name, title, bio, linkedin_url) VALUES (?, ?, ?, ?, ?)"
        ).run(entityId, p.name, p.title, p.bio, p.linkedin_url);
      }
      break;
    }
    case "undo_add_entity": {
      const entity = db.prepare("SELECT id FROM entities WHERE name = ?").get(data.name) as { id: number } | undefined;
      if (entity) {
        db.prepare("DELETE FROM affiliated_people WHERE entity_id = ?").run(entity.id);
        db.prepare("DELETE FROM entities WHERE id = ?").run(entity.id);
      }
      break;
    }
    case "undo_update_entity": {
      const setClauses = Object.keys(data.old)
        .map((k) => `${k} = ?`)
        .join(", ");
      const values = Object.values(data.old);
      values.push(data.entityId);
      db.prepare(`UPDATE entities SET ${setClauses} WHERE id = ?`).run(...values);
      break;
    }
    case "undo_add_person": {
      db.prepare("DELETE FROM affiliated_people WHERE id = ?").run(data.personId);
      break;
    }
    case "undo_remove_person": {
      db.prepare(
        "INSERT INTO affiliated_people (entity_id, name, title, bio, linkedin_url) VALUES (?, ?, ?, ?, ?)"
      ).run(data.entityId, data.name, data.title, data.bio, data.linkedin_url);
      break;
    }
    case "undo_rename_entity": {
      db.prepare("UPDATE entities SET name = ? WHERE id = ?").run(data.oldName, data.entityId);
      break;
    }
    case "undo_rename_person": {
      db.prepare("UPDATE affiliated_people SET name = ? WHERE id = ?").run(data.oldName, data.personId);
      break;
    }
    default:
      return { error: `Unknown undo action: ${row.action_type}` };
  }

  db.prepare("DELETE FROM undo_log WHERE id = 1").run();
  return { success: true, message: `Undone: ${desc}` };
}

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

  saveUndo(db, {
    type: "undo_add_entity",
    payload: { name: data.name },
    description: `Added ${data.name}`,
  });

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

  // Snapshot for undo
  const entityRow = db.prepare("SELECT * FROM entities WHERE id = ?").get(entity.id) as any;
  const peopleRows = db
    .prepare("SELECT name, title, bio, linkedin_url FROM affiliated_people WHERE entity_id = ?")
    .all(entity.id) as any[];

  db.transaction(() => {
    db.prepare("DELETE FROM affiliated_people WHERE entity_id = ?").run(entity.id);
    db.prepare("DELETE FROM entities WHERE id = ?").run(entity.id);
  })();

  saveUndo(db, {
    type: "undo_delete_entity",
    payload: { ...entityRow, people: peopleRows },
    description: `Deleted ${name}`,
  });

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

  // Snapshot old values for undo
  const oldRow = db.prepare("SELECT * FROM entities WHERE id = ?").get(entity.id) as any;
  const oldValues: any = {};
  for (const key of Object.keys(updates)) {
    const dbKey = key === "tags" ? "tags" : key;
    oldValues[dbKey] = oldRow[dbKey];
  }
  oldValues["last_verified"] = oldRow["last_verified"];

  setClauses.push("last_verified = ?");
  values.push(new Date().toISOString().split("T")[0]);
  values.push(entity.id);

  db.prepare(
    `UPDATE entities SET ${setClauses.join(", ")} WHERE id = ?`
  ).run(...values);

  saveUndo(db, {
    type: "undo_update_entity",
    payload: { entityId: entity.id, old: oldValues },
    description: `Updated ${name}`,
  });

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

  const personId = Number(info.lastInsertRowid);
  saveUndo(db, {
    type: "undo_add_person",
    payload: { personId },
    description: `Added ${personName} to ${entityName}`,
  });

  return { personId };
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

  saveUndo(db, {
    type: "undo_rename_entity",
    payload: { entityId: entity.id, oldName },
    description: `Renamed "${oldName}" to "${newName}"`,
  });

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

  saveUndo(db, {
    type: "undo_rename_person",
    payload: { personId: person.id, oldName: oldPersonName },
    description: `Renamed "${oldPersonName}" to "${newPersonName}" in ${entityName}`,
  });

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
      "SELECT * FROM affiliated_people WHERE entity_id = ? AND name = ?"
    )
    .get(entity.id, personName) as any | undefined;

  if (!person) {
    return { error: `"${personName}" not found in "${entityName}"` };
  }

  db.prepare("DELETE FROM affiliated_people WHERE id = ?").run(person.id);

  saveUndo(db, {
    type: "undo_remove_person",
    payload: {
      entityId: entity.id,
      name: person.name,
      title: person.title,
      bio: person.bio,
      linkedin_url: person.linkedin_url,
    },
    description: `Removed ${personName} from ${entityName}`,
  });

  return { success: true };
}

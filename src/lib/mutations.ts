import type { SqlClient } from "./db";
import type { NewEntityInput } from "./types";

interface UndoAction {
  type: string;
  payload: Record<string, unknown>;
  description: string;
}

async function saveUndo(db: SqlClient, action: UndoAction): Promise<void> {
  await db.query(
    `INSERT INTO undo_log (id, action_type, payload) VALUES (1, $1, $2)
     ON CONFLICT (id) DO UPDATE SET action_type = EXCLUDED.action_type, payload = EXCLUDED.payload`,
    [
      action.type,
      JSON.stringify({ ...action.payload, _desc: action.description }),
    ]
  );
}

export async function undoLastAction(
  db: SqlClient
): Promise<{ success: true; message: string } | { error: string }> {
  const rows = await db.query<{ action_type: string; payload: string }>(
    "SELECT action_type, payload FROM undo_log WHERE id = 1"
  );
  const row = rows[0];

  if (!row) {
    return { error: "Nothing to undo" };
  }

  const data = JSON.parse(row.payload);
  const desc = data._desc as string;

  switch (row.action_type) {
    case "undo_delete_entity": {
      await db.transaction(async (tx) => {
        const inserted = await tx.query<{ id: number }>(
          `INSERT INTO entities (name, category, role, relevance, tags, tracking, website, notes, last_verified)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
          [
            data.name ?? null,
            data.category ?? null,
            data.role ?? null,
            data.relevance ?? null,
            data.tags ?? null,
            data.tracking ?? null,
            data.website ?? null,
            data.notes ?? null,
            data.last_verified ?? null,
          ]
        );
        const entityId = inserted[0].id;
        for (const p of (data.people ?? []) as Array<{
          name: string;
          title: string | null;
          bio: string | null;
          linkedin_url: string | null;
        }>) {
          await tx.query(
            "INSERT INTO affiliated_people (entity_id, name, title, bio, linkedin_url) VALUES ($1, $2, $3, $4, $5)",
            [entityId, p.name, p.title, p.bio, p.linkedin_url]
          );
        }
      });
      break;
    }
    case "undo_add_entity": {
      await db.query("DELETE FROM entities WHERE name = $1", [data.name]);
      break;
    }
    case "undo_update_entity": {
      const keys = Object.keys(data.old);
      const setClauses = keys.map((k, i) => `${k} = $${i + 1}`).join(", ");
      const values: unknown[] = keys.map((k) => data.old[k] ?? null);
      values.push(data.entityId);
      await db.query(
        `UPDATE entities SET ${setClauses} WHERE id = $${values.length}`,
        values
      );
      break;
    }
    case "undo_add_person": {
      await db.query("DELETE FROM affiliated_people WHERE id = $1", [
        data.personId,
      ]);
      break;
    }
    case "undo_remove_person": {
      await db.query(
        "INSERT INTO affiliated_people (entity_id, name, title, bio, linkedin_url) VALUES ($1, $2, $3, $4, $5)",
        [
          data.entityId,
          data.name,
          data.title ?? null,
          data.bio ?? null,
          data.linkedin_url ?? null,
        ]
      );
      break;
    }
    case "undo_rename_entity": {
      await db.query("UPDATE entities SET name = $1 WHERE id = $2", [
        data.oldName,
        data.entityId,
      ]);
      break;
    }
    case "undo_rename_person": {
      await db.query("UPDATE affiliated_people SET name = $1 WHERE id = $2", [
        data.oldName,
        data.personId,
      ]);
      break;
    }
    default:
      return { error: `Unknown undo action: ${row.action_type}` };
  }

  await db.query("DELETE FROM undo_log WHERE id = 1");
  return { success: true, message: `Undone: ${desc}` };
}

export async function insertEntity(
  db: SqlClient,
  data: NewEntityInput
): Promise<{ entityId: number } | { error: string }> {
  const existing = await db.query<{ id: number }>(
    "SELECT id FROM entities WHERE name = $1",
    [data.name]
  );

  if (existing.length > 0) {
    return { error: `Entity "${data.name}" already exists` };
  }

  const today = new Date().toISOString().split("T")[0];

  const entityId = await db.transaction(async (tx) => {
    const inserted = await tx.query<{ id: number }>(
      `INSERT INTO entities (name, category, role, relevance, tags, tracking, website, notes, last_verified)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
      [
        data.name,
        data.category,
        data.role ?? null,
        data.relevance ?? "Medium",
        JSON.stringify(data.tags ?? []),
        "Active",
        data.website ?? null,
        data.notes ?? null,
        today,
      ]
    );

    const id = inserted[0].id;

    for (const person of data.affiliatedPeople ?? []) {
      await tx.query(
        "INSERT INTO affiliated_people (entity_id, name) VALUES ($1, $2)",
        [id, person]
      );
    }

    return id;
  });

  await saveUndo(db, {
    type: "undo_add_entity",
    payload: { name: data.name },
    description: `Added ${data.name}`,
  });

  return { entityId };
}

export async function deleteEntity(
  db: SqlClient,
  name: string
): Promise<{ success: true } | { error: string }> {
  const entities = await db.query<{ id: number }>(
    "SELECT id FROM entities WHERE name = $1",
    [name]
  );
  const entity = entities[0];

  if (!entity) {
    return { error: `Entity "${name}" not found` };
  }

  const entityRows = await db.query<Record<string, unknown>>(
    "SELECT * FROM entities WHERE id = $1",
    [entity.id]
  );
  const peopleRows = await db.query<Record<string, unknown>>(
    "SELECT name, title, bio, linkedin_url FROM affiliated_people WHERE entity_id = $1",
    [entity.id]
  );

  // ON DELETE CASCADE removes affiliated_people rows automatically.
  await db.query("DELETE FROM entities WHERE id = $1", [entity.id]);

  await saveUndo(db, {
    type: "undo_delete_entity",
    payload: { ...entityRows[0], people: peopleRows },
    description: `Deleted ${name}`,
  });

  return { success: true };
}

export async function updateEntity(
  db: SqlClient,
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
): Promise<{ success: true } | { error: string }> {
  const entities = await db.query<{ id: number }>(
    "SELECT id FROM entities WHERE name = $1",
    [name]
  );
  const entity = entities[0];

  if (!entity) {
    return { error: `Entity "${name}" not found` };
  }

  const setClauses: string[] = [];
  const values: unknown[] = [];

  const push = (col: string, value: unknown) => {
    values.push(value);
    setClauses.push(`${col} = $${values.length}`);
  };

  if (updates.category !== undefined) push("category", updates.category);
  if (updates.role !== undefined) push("role", updates.role);
  if (updates.relevance !== undefined) push("relevance", updates.relevance);
  if (updates.tags !== undefined) push("tags", JSON.stringify(updates.tags));
  if (updates.website !== undefined) push("website", updates.website);
  if (updates.notes !== undefined) push("notes", updates.notes);
  if (updates.tracking !== undefined) push("tracking", updates.tracking);

  if (setClauses.length === 0) {
    return { error: "No fields to update" };
  }

  const oldRows = await db.query<Record<string, unknown>>(
    "SELECT * FROM entities WHERE id = $1",
    [entity.id]
  );
  const oldRow = oldRows[0];
  const oldValues: Record<string, unknown> = {};
  for (const key of Object.keys(updates)) {
    oldValues[key] = oldRow[key];
  }
  oldValues["last_verified"] = oldRow["last_verified"];

  push("last_verified", new Date().toISOString().split("T")[0]);
  values.push(entity.id);

  await db.query(
    `UPDATE entities SET ${setClauses.join(", ")} WHERE id = $${values.length}`,
    values
  );

  await saveUndo(db, {
    type: "undo_update_entity",
    payload: { entityId: entity.id, old: oldValues },
    description: `Updated ${name}`,
  });

  return { success: true };
}

export async function addPersonToEntity(
  db: SqlClient,
  entityName: string,
  personName: string
): Promise<{ personId: number } | { error: string }> {
  const entities = await db.query<{ id: number }>(
    "SELECT id FROM entities WHERE name = $1",
    [entityName]
  );
  const entity = entities[0];

  if (!entity) {
    return { error: `Entity "${entityName}" not found` };
  }

  const existing = await db.query<{ id: number }>(
    "SELECT id FROM affiliated_people WHERE entity_id = $1 AND name = $2",
    [entity.id, personName]
  );

  if (existing.length > 0) {
    return {
      error: `"${personName}" is already affiliated with "${entityName}"`,
    };
  }

  const inserted = await db.query<{ id: number }>(
    "INSERT INTO affiliated_people (entity_id, name) VALUES ($1, $2) RETURNING id",
    [entity.id, personName]
  );

  const personId = inserted[0].id;
  await saveUndo(db, {
    type: "undo_add_person",
    payload: { personId },
    description: `Added ${personName} to ${entityName}`,
  });

  return { personId };
}

export async function renameEntity(
  db: SqlClient,
  oldName: string,
  newName: string
): Promise<{ success: true } | { error: string }> {
  const entities = await db.query<{ id: number }>(
    "SELECT id FROM entities WHERE name = $1",
    [oldName]
  );
  const entity = entities[0];

  if (!entity) {
    return { error: `Entity "${oldName}" not found` };
  }

  const conflict = await db.query<{ id: number }>(
    "SELECT id FROM entities WHERE name = $1",
    [newName]
  );

  if (conflict.length > 0) {
    return { error: `Entity "${newName}" already exists` };
  }

  await db.query("UPDATE entities SET name = $1 WHERE id = $2", [
    newName,
    entity.id,
  ]);

  await saveUndo(db, {
    type: "undo_rename_entity",
    payload: { entityId: entity.id, oldName },
    description: `Renamed "${oldName}" to "${newName}"`,
  });

  return { success: true };
}

export async function renamePerson(
  db: SqlClient,
  entityName: string,
  oldPersonName: string,
  newPersonName: string
): Promise<{ success: true } | { error: string }> {
  const entities = await db.query<{ id: number }>(
    "SELECT id FROM entities WHERE name = $1",
    [entityName]
  );
  const entity = entities[0];

  if (!entity) {
    return { error: `Entity "${entityName}" not found` };
  }

  const persons = await db.query<{ id: number }>(
    "SELECT id FROM affiliated_people WHERE entity_id = $1 AND name = $2",
    [entity.id, oldPersonName]
  );
  const person = persons[0];

  if (!person) {
    return { error: `"${oldPersonName}" not found in "${entityName}"` };
  }

  await db.query("UPDATE affiliated_people SET name = $1 WHERE id = $2", [
    newPersonName,
    person.id,
  ]);

  await saveUndo(db, {
    type: "undo_rename_person",
    payload: { personId: person.id, oldName: oldPersonName },
    description: `Renamed "${oldPersonName}" to "${newPersonName}" in ${entityName}`,
  });

  return { success: true };
}

export async function removePersonFromEntity(
  db: SqlClient,
  entityName: string,
  personName: string
): Promise<{ success: true } | { error: string }> {
  const entities = await db.query<{ id: number }>(
    "SELECT id FROM entities WHERE name = $1",
    [entityName]
  );
  const entity = entities[0];

  if (!entity) {
    return { error: `Entity "${entityName}" not found` };
  }

  const persons = await db.query<{
    id: number;
    name: string;
    title: string | null;
    bio: string | null;
    linkedin_url: string | null;
  }>(
    "SELECT id, name, title, bio, linkedin_url FROM affiliated_people WHERE entity_id = $1 AND name = $2",
    [entity.id, personName]
  );
  const person = persons[0];

  if (!person) {
    return { error: `"${personName}" not found in "${entityName}"` };
  }

  await db.query("DELETE FROM affiliated_people WHERE id = $1", [person.id]);

  await saveUndo(db, {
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

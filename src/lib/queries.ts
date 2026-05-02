import type { SqlClient } from "./db";
import type { EntityDetail, TreeNode } from "./types";

interface JoinedRow {
  id: number;
  name: string;
  category: string;
  person_id: number | null;
  person_name: string | null;
}

export async function getEntityTree(db: SqlClient): Promise<TreeNode> {
  const rows = await db.query<JoinedRow>(
    `SELECT e.id, e.name, e.category,
            ap.id AS person_id, ap.name AS person_name
     FROM entities e
     LEFT JOIN affiliated_people ap ON ap.entity_id = e.id
     ORDER BY e.category, e.name, ap.name`
  );

  const categoryMap = new Map<
    string,
    Map<
      number,
      { name: string; category: string; people: { id: number; name: string }[] }
    >
  >();

  for (const row of rows) {
    if (!categoryMap.has(row.category)) {
      categoryMap.set(row.category, new Map());
    }
    const entities = categoryMap.get(row.category)!;
    if (!entities.has(row.id)) {
      entities.set(row.id, {
        name: row.name,
        category: row.category,
        people: [],
      });
    }
    if (row.person_id !== null && row.person_name !== null) {
      entities.get(row.id)!.people.push({
        id: row.person_id,
        name: row.person_name,
      });
    }
  }

  return {
    name: "Armenia Innovation Ecosystem",
    nodeType: "root",
    children: Array.from(categoryMap.entries()).map(([category, entities]) => ({
      name: category,
      category,
      nodeType: "category" as const,
      children: Array.from(entities.entries()).map(([entityId, entity]) => ({
        name: entity.name,
        category: entity.category,
        entityId,
        nodeType: "entity" as const,
        children: entity.people.map((p) => ({
          name: p.name,
          personId: p.id,
          entityId,
          category: entity.category,
          nodeType: "person" as const,
        })),
      })),
    })),
  };
}

interface EntityRowDb {
  id: number;
  name: string;
  category: string;
  role: string | null;
  relevance: string | null;
  tags: string | null;
  tracking: string | null;
  website: string | null;
  notes: string | null;
  last_verified: string | null;
}

interface PersonRowDb {
  id: number;
  name: string;
  title: string | null;
  bio: string | null;
  linkedin_url: string | null;
  lookup_updated_at: string | Date | null;
}

export async function getEntityById(
  db: SqlClient,
  id: number
): Promise<EntityDetail | null> {
  const rows = await db.query<EntityRowDb>(
    "SELECT * FROM entities WHERE id = $1",
    [id]
  );
  const row = rows[0];
  if (!row) return null;

  const people = await db.query<PersonRowDb>(
    "SELECT id, name, title, bio, linkedin_url, lookup_updated_at FROM affiliated_people WHERE entity_id = $1",
    [id]
  );

  return {
    id: row.id,
    name: row.name,
    category: row.category,
    role: row.role,
    relevance: row.relevance,
    tags: row.tags ? JSON.parse(row.tags) : [],
    tracking: row.tracking,
    website: row.website,
    notes: row.notes,
    lastVerified: row.last_verified,
    affiliatedPeople: people.map((p) => ({
      id: p.id,
      name: p.name,
      title: p.title,
      bio: p.bio,
      linkedinUrl: p.linkedin_url,
      lookupUpdatedAt:
        p.lookup_updated_at instanceof Date
          ? p.lookup_updated_at.toISOString()
          : p.lookup_updated_at,
    })),
  };
}

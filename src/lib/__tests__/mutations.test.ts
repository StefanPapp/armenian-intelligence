import { describe, it, expect, beforeEach } from "vitest";
import { createTestDb } from "@/lib/db-test";
import { insertEntity } from "@/lib/mutations";
import type { SqlClient } from "@/lib/db";

describe("insertEntity", () => {
  let db: SqlClient;

  beforeEach(async () => {
    db = await createTestDb();
  });

  it("inserts entity with affiliated people and returns entityId", async () => {
    const result = await insertEntity(db, {
      name: "TestCorp",
      category: "Startups",
      role: "Test company",
      relevance: "High",
      tags: ["AI/ML", "B2B"],
      website: "https://testcorp.am",
      notes: "A test entity",
      affiliatedPeople: ["John Doe", "Jane Smith"],
    });

    expect(result).toHaveProperty("entityId");
    const { entityId } = result as { entityId: number };

    const entityRows = await db.query<{
      name: string;
      category: string;
      role: string | null;
      relevance: string | null;
      tags: string | null;
      tracking: string | null;
      last_verified: string | null;
      website: string | null;
    }>("SELECT * FROM entities WHERE id = $1", [entityId]);
    const entity = entityRows[0];
    expect(entity.name).toBe("TestCorp");
    expect(entity.category).toBe("Startups");
    expect(entity.role).toBe("Test company");
    expect(entity.relevance).toBe("High");
    expect(JSON.parse(entity.tags!)).toEqual(["AI/ML", "B2B"]);
    expect(entity.tracking).toBe("Active");
    expect(entity.last_verified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(entity.website).toBe("https://testcorp.am");

    const people = await db.query<{ name: string }>(
      "SELECT name FROM affiliated_people WHERE entity_id = $1 ORDER BY name",
      [entityId]
    );
    expect(people).toHaveLength(2);
    expect(people[0].name).toBe("Jane Smith");
    expect(people[1].name).toBe("John Doe");
  });

  it("returns error on duplicate name", async () => {
    await insertEntity(db, { name: "DupCorp", category: "Startups" });
    const result = await insertEntity(db, {
      name: "DupCorp",
      category: "NGOs",
    });
    expect(result).toHaveProperty("error");
    expect((result as { error: string }).error).toContain("already exists");
  });

  it("defaults relevance to Medium, tags to empty, no people", async () => {
    const result = await insertEntity(db, {
      name: "MinimalCorp",
      category: "NGOs",
    });
    const { entityId } = result as { entityId: number };

    const entityRows = await db.query<{ relevance: string; tags: string }>(
      "SELECT * FROM entities WHERE id = $1",
      [entityId]
    );
    const entity = entityRows[0];
    expect(entity.relevance).toBe("Medium");
    expect(JSON.parse(entity.tags)).toEqual([]);

    const people = await db.query(
      "SELECT * FROM affiliated_people WHERE entity_id = $1",
      [entityId]
    );
    expect(people).toHaveLength(0);
  });
});

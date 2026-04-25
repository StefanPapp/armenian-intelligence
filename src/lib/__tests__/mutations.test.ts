import { describe, it, expect, beforeEach } from "vitest";
import { createDb } from "@/lib/db";
import { insertEntity } from "@/lib/mutations";
import type Database from "better-sqlite3";

describe("insertEntity", () => {
  let db: Database.Database;

  beforeEach(() => {
    db = createDb(":memory:");
  });

  it("inserts entity with affiliated people and returns entityId", () => {
    const result = insertEntity(db, {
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

    const entity = db
      .prepare("SELECT * FROM entities WHERE id = ?")
      .get(entityId) as any;
    expect(entity.name).toBe("TestCorp");
    expect(entity.category).toBe("Startups");
    expect(entity.role).toBe("Test company");
    expect(entity.relevance).toBe("High");
    expect(JSON.parse(entity.tags)).toEqual(["AI/ML", "B2B"]);
    expect(entity.tracking).toBe("Active");
    expect(entity.last_verified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(entity.website).toBe("https://testcorp.am");

    const people = db
      .prepare("SELECT name FROM affiliated_people WHERE entity_id = ? ORDER BY name")
      .all(entityId) as any[];
    expect(people).toHaveLength(2);
    expect(people[0].name).toBe("Jane Smith");
    expect(people[1].name).toBe("John Doe");
  });

  it("returns error on duplicate name", () => {
    insertEntity(db, { name: "DupCorp", category: "Startups" });
    const result = insertEntity(db, { name: "DupCorp", category: "NGOs" });
    expect(result).toHaveProperty("error");
    expect((result as { error: string }).error).toContain("already exists");
  });

  it("defaults relevance to Medium, tags to empty, no people", () => {
    const result = insertEntity(db, {
      name: "MinimalCorp",
      category: "NGOs",
    });
    const { entityId } = result as { entityId: number };

    const entity = db
      .prepare("SELECT * FROM entities WHERE id = ?")
      .get(entityId) as any;
    expect(entity.relevance).toBe("Medium");
    expect(JSON.parse(entity.tags)).toEqual([]);

    const people = db
      .prepare("SELECT * FROM affiliated_people WHERE entity_id = ?")
      .all(entityId) as any[];
    expect(people).toHaveLength(0);
  });
});

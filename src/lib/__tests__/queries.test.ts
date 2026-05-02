import { describe, it, expect, beforeEach } from "vitest";
import { createTestDb } from "@/lib/db-test";
import { seedDatabase } from "@/lib/seed";
import { getEntityTree, getEntityById } from "@/lib/queries";
import type { SqlClient } from "@/lib/db";

describe("queries", () => {
  let db: SqlClient;

  beforeEach(async () => {
    db = await createTestDb();
    await seedDatabase(db);
  });

  describe("getEntityTree", () => {
    it("returns a tree rooted at Armenia Innovation Ecosystem", async () => {
      const tree = await getEntityTree(db);
      expect(tree.name).toBe("Armenia Innovation Ecosystem");
      expect(tree.nodeType).toBe("root");
      expect(tree.children).toBeDefined();
      expect(tree.children!.length).toBe(6);
    });

    it("categories contain entities with correct nodeTypes", async () => {
      const tree = await getEntityTree(db);
      const category = tree.children![0];
      expect(category.nodeType).toBe("category");
      expect(category.category).toBeDefined();
      expect(category.children!.length).toBeGreaterThan(0);

      const entity = category.children![0];
      expect(entity.nodeType).toBe("entity");
      expect(entity.entityId).toBeGreaterThan(0);
    });

    it("entities contain affiliated people as children", async () => {
      const tree = await getEntityTree(db);
      const allEntities = tree.children!.flatMap((c) => c.children!);
      const withPeople = allEntities.find(
        (e) => e.children && e.children.length > 0
      );
      expect(withPeople).toBeDefined();
      expect(withPeople!.children![0].nodeType).toBe("person");
      expect(withPeople!.children![0].personId).toBeGreaterThan(0);
    });
  });

  describe("getEntityById", () => {
    it("returns entity with all fields and affiliated people", async () => {
      const detail = await getEntityById(db, 1);
      expect(detail).not.toBeNull();
      expect(detail!.name).toBe("PicsArt");
      expect(detail!.category).toBe("Startups");
      expect(detail!.tags).toBeInstanceOf(Array);
      expect(detail!.tags.length).toBeGreaterThan(0);
      expect(detail!.affiliatedPeople).toBeInstanceOf(Array);
      expect(detail!.affiliatedPeople.length).toBe(2);
    });

    it("returns null for non-existent entity", async () => {
      const detail = await getEntityById(db, 9999);
      expect(detail).toBeNull();
    });
  });
});

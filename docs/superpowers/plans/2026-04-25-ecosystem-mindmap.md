# Ecosystem Mind Map Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** Build an interactive radial mind map of the Armenia Innovation Ecosystem with a slide-in detail panel, backed by SQLite with dummy data.

**Architecture:** Next.js 16 App Router serves a single page. A "use client" D3.js component renders a radial tree (center to categories to entities to people). Two API routes (/api/entities for tree data, /api/entities/[id] for detail) read from SQLite via better-sqlite3. Clicking entity/person nodes opens a 380px side panel.

**Tech Stack:** Next.js 16, TypeScript, D3.js v7, better-sqlite3, Tailwind CSS v4, Vitest

---

## File Map

| File | Responsibility |
|---|---|
| `src/lib/types.ts` | TypeScript types for entities, people, tree nodes |
| `src/lib/db.ts` | SQLite connection singleton and schema init |
| `src/lib/seed.ts` | Dummy seed data (15 entities, ~30 people) |
| `src/lib/queries.ts` | getEntityTree(), getEntityById() pure query functions |
| `src/lib/__tests__/queries.test.ts` | Unit tests for query functions |
| `src/app/api/entities/route.ts` | GET /api/entities returns tree JSON |
| `src/app/api/entities/[id]/route.ts` | GET /api/entities/:id returns entity detail |
| `src/components/mind-map.tsx` | use client D3 radial tree canvas |
| `src/components/detail-panel.tsx` | use client slide-in detail panel |
| `src/app/page.tsx` | Main page wires map and panel together |
| `src/app/layout.tsx` | Root layout (modify generated file) |
| `src/app/globals.css` | Append custom styles to generated file |
| `next.config.ts` | Add serverExternalPackages for better-sqlite3 |
| `vitest.config.ts` | Vitest config with path aliases |

---

### Task 1: Project Scaffolding and Configuration

**Files:**
- Create: project via create-next-app, then modify next.config.ts, .gitignore, add vitest.config.ts

- [ ] **Step 1: Create Next.js project**

Run in the project directory:

```bash
cd /Users/stefanpapp/src/armenian-intelligence
bunx create-next-app@latest . --typescript --tailwind --eslint --app --src-dir --import-alias "@/*" --use-bun
```

If prompted about non-empty directory, confirm to proceed. The existing docs/ and .superpowers/ directories will not conflict.

- [ ] **Step 2: Install additional dependencies**

```bash
bun add better-sqlite3 d3
bun add -d @types/better-sqlite3 @types/d3 vitest
```

- [ ] **Step 3: Configure next.config.ts**

Replace the contents of next.config.ts:

```typescript
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["better-sqlite3"],
};

export default nextConfig;
```

- [ ] **Step 4: Create vitest.config.ts**

```typescript
import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  test: {
    environment: "node",
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
});
```

- [ ] **Step 5: Update .gitignore**

Append to .gitignore:

```
db/*.db
.superpowers/
```

- [ ] **Step 6: Create db directory**

```bash
mkdir -p db
```

- [ ] **Step 7: Verify project builds**

```bash
bun run build
```

Expected: Build succeeds with no errors.

- [ ] **Step 8: Commit**

```bash
git init && git add -A && git commit -m "chore: scaffold Next.js 16 project with D3, better-sqlite3, Tailwind"
```

---

### Task 2: TypeScript Types and Database Layer (TDD)

**Files:**
- Create: src/lib/types.ts, src/lib/db.ts, src/lib/seed.ts, src/lib/queries.ts
- Test: src/lib/__tests__/queries.test.ts

- [ ] **Step 1: Create types.ts**

```typescript
// src/lib/types.ts

export interface EntityRow {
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

export interface PersonRow {
  id: number;
  entity_id: number;
  name: string;
}

export interface EntityDetail {
  id: number;
  name: string;
  category: string;
  role: string | null;
  relevance: string | null;
  tags: string[];
  tracking: string | null;
  website: string | null;
  notes: string | null;
  lastVerified: string | null;
  affiliatedPeople: { id: number; name: string }[];
}

export interface TreeNode {
  name: string;
  category?: string;
  entityId?: number;
  personId?: number;
  nodeType: "root" | "category" | "entity" | "person";
  children?: TreeNode[];
}
```

- [ ] **Step 2: Write the failing test**

Create src/lib/__tests__/queries.test.ts:

```typescript
import { describe, it, expect, beforeEach } from "vitest";
import { createDb } from "@/lib/db";
import { seedDatabase } from "@/lib/seed";
import { getEntityTree, getEntityById } from "@/lib/queries";
import type Database from "better-sqlite3";

describe("queries", () => {
  let db: Database.Database;

  beforeEach(() => {
    db = createDb(":memory:");
    seedDatabase(db);
  });

  describe("getEntityTree", () => {
    it("returns a tree rooted at Armenia Innovation Ecosystem", () => {
      const tree = getEntityTree(db);
      expect(tree.name).toBe("Armenia Innovation Ecosystem");
      expect(tree.nodeType).toBe("root");
      expect(tree.children).toBeDefined();
      expect(tree.children!.length).toBe(6);
    });

    it("categories contain entities with correct nodeTypes", () => {
      const tree = getEntityTree(db);
      const category = tree.children![0];
      expect(category.nodeType).toBe("category");
      expect(category.category).toBeDefined();
      expect(category.children!.length).toBeGreaterThan(0);

      const entity = category.children![0];
      expect(entity.nodeType).toBe("entity");
      expect(entity.entityId).toBeGreaterThan(0);
    });

    it("entities contain affiliated people as children", () => {
      const tree = getEntityTree(db);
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
    it("returns entity with all fields and affiliated people", () => {
      const detail = getEntityById(db, 1);
      expect(detail).not.toBeNull();
      expect(detail!.name).toBe("PicsArt");
      expect(detail!.category).toBe("Startups");
      expect(detail!.tags).toBeInstanceOf(Array);
      expect(detail!.tags.length).toBeGreaterThan(0);
      expect(detail!.affiliatedPeople).toBeInstanceOf(Array);
      expect(detail!.affiliatedPeople.length).toBe(2);
    });

    it("returns null for non-existent entity", () => {
      const detail = getEntityById(db, 9999);
      expect(detail).toBeNull();
    });
  });
});
```

- [ ] **Step 3: Run test to verify it fails**

```bash
bunx vitest run src/lib/__tests__/queries.test.ts
```

Expected: FAIL — cannot resolve @/lib/db, @/lib/seed, @/lib/queries.

- [ ] **Step 4: Create db.ts**

```typescript
// src/lib/db.ts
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
```

- [ ] **Step 5: Create seed.ts**

```typescript
// src/lib/seed.ts
import type Database from "better-sqlite3";

interface SeedEntity {
  name: string;
  category: string;
  role: string;
  relevance: string;
  tags: string[];
  tracking: string;
  website: string;
  notes: string;
  lastVerified: string;
  people: string[];
}

const SEED_DATA: SeedEntity[] = [
  {
    name: "PicsArt",
    category: "Startups",
    role: "AI-powered creative platform",
    relevance: "High",
    tags: ["AI/ML", "Consumer", "Mobile"],
    tracking: "Active",
    website: "https://picsart.com",
    notes:
      "Leading Armenian tech company. Series C funded. HQ in San Francisco with large Yerevan R&D office (~500 engineers).",
    lastVerified: "2026-03-15",
    people: ["Hovhannes Tamrazian", "Artavazd Simonyan"],
  },
  {
    name: "Krisp",
    category: "Startups",
    role: "AI-powered noise cancellation",
    relevance: "High",
    tags: ["AI/ML", "B2B", "Audio"],
    tracking: "Active",
    website: "https://krisp.ai",
    notes:
      "Noise cancellation technology used by millions. Founded in Yerevan, globally distributed team.",
    lastVerified: "2026-02-20",
    people: ["Davit Baghdasaryan", "Arto Minasyan"],
  },
  {
    name: "Sololearn",
    category: "Startups",
    role: "Coding education platform",
    relevance: "Medium",
    tags: ["EdTech", "Mobile", "Consumer"],
    tracking: "Active",
    website: "https://sololearn.com",
    notes:
      "Mobile-first coding education with 30M+ users worldwide. Founded in Armenia.",
    lastVerified: "2026-01-10",
    people: ["Yeva Hyusyan", "Davit Kocharyan"],
  },
  {
    name: "Granatus Ventures",
    category: "VCs / Investment",
    role: "Early-stage venture fund",
    relevance: "High",
    tags: ["VC", "Seed", "Series A"],
    tracking: "Active",
    website: "https://granatus.vc",
    notes:
      "Armenia-focused VC fund. Investments in deep tech and enterprise software startups across the region.",
    lastVerified: "2026-03-01",
    people: ["Vazgen Abrahamyan", "Tatev Sargsyan"],
  },
  {
    name: "SmartGate VC",
    category: "VCs / Investment",
    role: "Venture capital firm",
    relevance: "Medium",
    tags: ["VC", "Growth", "Tech"],
    tracking: "Watching",
    website: "https://smartgate.vc",
    notes:
      "Regional venture fund with portfolio companies across South Caucasus and Eastern Europe.",
    lastVerified: "2026-02-15",
    people: ["Armen Gasparyan"],
  },
  {
    name: "HIVE",
    category: "Accelerators",
    role: "Startup accelerator and co-working",
    relevance: "High",
    tags: ["Accelerator", "Coworking", "Mentorship"],
    tracking: "Active",
    website: "https://hiveyerevan.com",
    notes:
      "Premier startup accelerator in Yerevan. Runs 2 cohorts per year with international mentors.",
    lastVerified: "2026-03-20",
    people: ["Astghik Hovhannisyan", "Suren Markosyan"],
  },
  {
    name: "FAST Foundation",
    category: "Accelerators",
    role: "Science and technology advancement",
    relevance: "High",
    tags: ["Foundation", "Science", "Grants"],
    tracking: "Active",
    website: "https://fast.foundation",
    notes:
      "Foundation for Armenian Science and Technology. Funds research and connects diaspora experts.",
    lastVerified: "2026-04-01",
    people: ["Armen Orujyan", "Lilit Mkrtchyan"],
  },
  {
    name: "EIF Armenia",
    category: "Government",
    role: "Enterprise incubator foundation",
    relevance: "High",
    tags: ["Government", "Incubator", "Policy"],
    tracking: "Active",
    website: "https://eif.am",
    notes:
      "Government-backed foundation supporting IT sector development. Runs multiple incubation programs.",
    lastVerified: "2026-03-10",
    people: ["Bagrat Yengibaryan", "Anna Mkrtchyan"],
  },
  {
    name: "Ministry of HTI",
    category: "Government",
    role: "Ministry of High-Tech Industry",
    relevance: "High",
    tags: ["Government", "Policy", "Regulation"],
    tracking: "Active",
    website: "https://hti.am",
    notes:
      "Government ministry responsible for tech industry policy, digital transformation, and innovation strategy.",
    lastVerified: "2026-04-05",
    people: ["Robert Khachatryan", "Mkhitar Hayrapetyan"],
  },
  {
    name: "AUA",
    category: "Academia",
    role: "American University of Armenia",
    relevance: "High",
    tags: ["University", "Research", "CS"],
    tracking: "Active",
    website: "https://aua.am",
    notes:
      "Leading private university with strong CS and engineering programs. Close ties to Silicon Valley through AGBU.",
    lastVerified: "2026-02-28",
    people: ["Bruce Boghosian", "Aram Hajian"],
  },
  {
    name: "YSU CS Department",
    category: "Academia",
    role: "Yerevan State University Computer Science",
    relevance: "Medium",
    tags: ["University", "Research", "CS"],
    tracking: "Active",
    website: "https://ysu.am",
    notes:
      "Largest university in Armenia. CS department produces majority of Armenian software engineers.",
    lastVerified: "2026-01-15",
    people: ["Hrachya Astsatryan", "Vardan Mkrttchian"],
  },
  {
    name: "Polytechnic University",
    category: "Academia",
    role: "National Polytechnic University of Armenia",
    relevance: "Medium",
    tags: ["University", "Engineering", "Research"],
    tracking: "Watching",
    website: "https://polytech.am",
    notes:
      "Technical university with focus on engineering and applied sciences. Key supplier of hardware/embedded talent.",
    lastVerified: "2025-12-20",
    people: ["Gor Hovhannisyan"],
  },
  {
    name: "TUMO",
    category: "NGOs",
    role: "Center for creative technologies",
    relevance: "High",
    tags: ["Education", "Youth", "Creative Tech"],
    tracking: "Active",
    website: "https://tumo.org",
    notes:
      "Free after-school education for teens in tech and design. Model replicated in Paris, Berlin, Beirut, and more.",
    lastVerified: "2026-04-10",
    people: ["Sam Simonian", "Marie Lou Papazian"],
  },
  {
    name: "Birthright Armenia",
    category: "NGOs",
    role: "Diaspora engagement program",
    relevance: "Medium",
    tags: ["Diaspora", "Volunteering", "Cultural"],
    tracking: "Active",
    website: "https://birthrightarmenia.org",
    notes:
      "Connects diaspora Armenians with volunteer and internship opportunities. Pipeline for tech talent returning to Armenia.",
    lastVerified: "2026-03-05",
    people: ["Sevan Kabakian", "Anahit Gevorgyan"],
  },
  {
    name: "AGBU",
    category: "NGOs",
    role: "Armenian General Benevolent Union",
    relevance: "Medium",
    tags: ["Diaspora", "Education", "Philanthropy"],
    tracking: "Active",
    website: "https://agbu.org",
    notes:
      "Largest Armenian diaspora organization. Funds educational programs including AUA. Global network of chapters.",
    lastVerified: "2026-02-10",
    people: ["Berge Setrakian", "Vasken Yacoubian"],
  },
];

export function seedDatabase(db: Database.Database): void {
  const count = db.prepare("SELECT COUNT(*) as count FROM entities").get() as {
    count: number;
  };
  if (count.count > 0) return;

  const insertEntity = db.prepare(`
    INSERT INTO entities (name, category, role, relevance, tags, tracking, website, notes, last_verified)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertPerson = db.prepare(
    "INSERT INTO affiliated_people (entity_id, name) VALUES (?, ?)"
  );

  const seed = db.transaction(() => {
    for (const entity of SEED_DATA) {
      const info = insertEntity.run(
        entity.name,
        entity.category,
        entity.role,
        entity.relevance,
        JSON.stringify(entity.tags),
        entity.tracking,
        entity.website,
        entity.notes,
        entity.lastVerified
      );
      for (const person of entity.people) {
        insertPerson.run(info.lastInsertRowid, person);
      }
    }
  });

  seed();
}
```

- [ ] **Step 6: Create queries.ts**

```typescript
// src/lib/queries.ts
import type Database from "better-sqlite3";
import type { EntityRow, EntityDetail, TreeNode } from "./types";

interface JoinedRow {
  id: number;
  name: string;
  category: string;
  person_id: number | null;
  person_name: string | null;
}

export function getEntityTree(db: Database.Database): TreeNode {
  const rows = db
    .prepare(
      `SELECT e.id, e.name, e.category,
              ap.id AS person_id, ap.name AS person_name
       FROM entities e
       LEFT JOIN affiliated_people ap ON ap.entity_id = e.id
       ORDER BY e.category, e.name, ap.name`
    )
    .all() as JoinedRow[];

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

export function getEntityById(
  db: Database.Database,
  id: number
): EntityDetail | null {
  const row = db
    .prepare("SELECT * FROM entities WHERE id = ?")
    .get(id) as EntityRow | undefined;

  if (!row) return null;

  const people = db
    .prepare("SELECT id, name FROM affiliated_people WHERE entity_id = ?")
    .all(id) as { id: number; name: string }[];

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
    affiliatedPeople: people,
  };
}
```

- [ ] **Step 7: Run tests**

```bash
bunx vitest run src/lib/__tests__/queries.test.ts
```

Expected: All 5 tests PASS.

- [ ] **Step 8: Commit**

```bash
git add src/lib/ vitest.config.ts
git commit -m "feat: add SQLite database layer with types, seed data, and query functions"
```

---

### Task 3: API Routes

**Files:**
- Create: src/app/api/entities/route.ts, src/app/api/entities/[id]/route.ts

- [ ] **Step 1: Create GET /api/entities route**

```typescript
// src/app/api/entities/route.ts
import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { seedDatabase } from "@/lib/seed";
import { getEntityTree } from "@/lib/queries";

export async function GET() {
  const db = getDb();
  seedDatabase(db);
  const tree = getEntityTree(db);
  return NextResponse.json(tree);
}
```

- [ ] **Step 2: Create GET /api/entities/[id] route**

Note: In Next.js 16, params is a Promise and must be awaited.

```typescript
// src/app/api/entities/[id]/route.ts
import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { seedDatabase } from "@/lib/seed";
import { getEntityById } from "@/lib/queries";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const numId = Number(id);

  if (Number.isNaN(numId)) {
    return NextResponse.json({ error: "Invalid ID" }, { status: 400 });
  }

  const db = getDb();
  seedDatabase(db);
  const entity = getEntityById(db, numId);

  if (!entity) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json(entity);
}
```

- [ ] **Step 3: Verify routes with dev server**

Start dev server, then test both endpoints:

```bash
curl -s http://localhost:3000/api/entities | head -c 200
curl -s http://localhost:3000/api/entities/1 | head -c 200
```

Expected: First returns JSON with "Armenia Innovation Ecosystem" root. Second returns PicsArt entity detail with affiliatedPeople array.

- [ ] **Step 4: Commit**

```bash
git add src/app/api/
git commit -m "feat: add API routes for entity tree and entity detail"
```

---

### Task 4: Detail Panel Component

**Files:**
- Create: src/components/detail-panel.tsx

- [ ] **Step 1: Create detail-panel.tsx**

```tsx
// src/components/detail-panel.tsx
"use client";

import type { EntityDetail } from "@/lib/types";

const CATEGORY_COLORS: Record<string, string> = {
  Startups: "#3b82f6",
  "VCs / Investment": "#8b5cf6",
  Accelerators: "#f59e0b",
  Government: "#ef4444",
  Academia: "#10b981",
  NGOs: "#ec4899",
};

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

interface DetailPanelProps {
  entity: EntityDetail | null;
  personName: string | null;
  onClose: () => void;
  onSelectEntity: (entityId: number) => void;
}

export function DetailPanel({
  entity,
  personName,
  onClose,
  onSelectEntity,
}: DetailPanelProps) {
  if (!entity) return null;

  const isPersonView = personName !== null;
  const color = CATEGORY_COLORS[entity.category] ?? "#666";

  return (
    <div className="w-[380px] shrink-0 bg-[#161822] border-l border-[#252838] flex flex-col overflow-y-auto">
      {/* Header */}
      <div className="p-5 border-b border-[#252838] relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-[#666] hover:text-white text-xl leading-none"
        >
          x
        </button>
        <h2 className="text-xl font-semibold text-white pr-8">
          {isPersonView ? personName : entity.name}
        </h2>
        {isPersonView ? (
          <button
            onClick={() => onSelectEntity(entity.id)}
            className="text-sm mt-2 hover:underline"
            style={{ color }}
          >
            Affiliated with: {entity.name}
          </button>
        ) : (
          <span
            className="inline-block mt-2 px-3 py-1 rounded-full text-xs font-medium"
            style={{
              backgroundColor: `${color}20`,
              color,
            }}
          >
            {entity.category}
          </span>
        )}
      </div>

      {/* Body */}
      <div className="p-5 space-y-5">
        {isPersonView ? (
          <p className="text-sm text-[#666]">
            Person details will be available in a future version.
          </p>
        ) : (
          <>
            {entity.role && <Field label="Role" value={entity.role} />}

            {entity.relevance && (
              <div>
                <div className="text-[11px] uppercase tracking-wider text-[#666] mb-1.5">
                  Relevance
                </div>
                <div
                  className="text-sm"
                  style={{
                    color:
                      entity.relevance === "High"
                        ? "#10b981"
                        : entity.relevance === "Medium"
                          ? "#f59e0b"
                          : "#666",
                  }}
                >
                  {entity.relevance}
                </div>
              </div>
            )}

            {entity.website && (
              <div>
                <div className="text-[11px] uppercase tracking-wider text-[#666] mb-1.5">
                  Website
                </div>
                <a
                  href={entity.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-[#3b82f6] hover:underline break-all"
                >
                  {entity.website}
                </a>
              </div>
            )}

            {entity.tags.length > 0 && (
              <div>
                <div className="text-[11px] uppercase tracking-wider text-[#666] mb-1.5">
                  Tags
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {entity.tags.map((tag) => (
                    <span
                      key={tag}
                      className="px-2 py-0.5 rounded text-xs bg-[#252838] text-[#aaa]"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {entity.tracking && (
              <div>
                <div className="text-[11px] uppercase tracking-wider text-[#666] mb-1.5">
                  Tracking
                </div>
                <span
                  className="inline-block px-3 py-1 rounded-full text-xs"
                  style={{
                    backgroundColor:
                      entity.tracking === "Active"
                        ? "rgba(16,185,129,0.15)"
                        : entity.tracking === "Watching"
                          ? "rgba(245,158,11,0.15)"
                          : "rgba(102,102,102,0.15)",
                    color:
                      entity.tracking === "Active"
                        ? "#10b981"
                        : entity.tracking === "Watching"
                          ? "#f59e0b"
                          : "#666",
                  }}
                >
                  {entity.tracking}
                </span>
              </div>
            )}

            {entity.lastVerified && (
              <Field label="Last Verified" value={entity.lastVerified} />
            )}

            {entity.notes && <Field label="Notes" value={entity.notes} />}

            {entity.affiliatedPeople.length > 0 && (
              <div>
                <div className="text-[11px] uppercase tracking-wider text-[#666] mb-1.5">
                  Affiliated People
                </div>
                <ul className="space-y-1">
                  {entity.affiliatedPeople.map((person) => (
                    <li
                      key={person.id}
                      className="flex items-center gap-2 p-2 rounded-lg bg-[#1e2235] text-sm text-[#ccc]"
                    >
                      <div
                        className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold text-white shrink-0"
                        style={{ backgroundColor: color }}
                      >
                        {getInitials(person.name)}
                      </div>
                      {person.name}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[11px] uppercase tracking-wider text-[#666] mb-1.5">
        {label}
      </div>
      <div className="text-sm text-[#ccc] leading-relaxed">{value}</div>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/detail-panel.tsx
git commit -m "feat: add detail panel component for entity and person views"
```

---

### Task 5: Mind Map D3 Component

**Files:**
- Create: src/components/mind-map.tsx

- [ ] **Step 1: Create mind-map.tsx**

```tsx
// src/components/mind-map.tsx
"use client";

import { useEffect, useRef, useState } from "react";
import * as d3 from "d3";
import type { TreeNode } from "@/lib/types";

const CATEGORY_COLORS: Record<string, string> = {
  Startups: "#3b82f6",
  "VCs / Investment": "#8b5cf6",
  Accelerators: "#f59e0b",
  Government: "#ef4444",
  Academia: "#10b981",
  NGOs: "#ec4899",
};

function nodeRadius(type: string): number {
  switch (type) {
    case "root":
      return 32;
    case "category":
      return 22;
    case "entity":
      return 16;
    case "person":
      return 8;
    default:
      return 10;
  }
}

function nodeColor(d: d3.HierarchyPointNode<TreeNode>): string {
  let current: d3.HierarchyPointNode<TreeNode> | null = d;
  while (current) {
    if (current.data.category && CATEGORY_COLORS[current.data.category]) {
      return CATEGORY_COLORS[current.data.category];
    }
    current = current.parent;
  }
  return "#3b82f6";
}

function radialPoint(angle: number, radius: number): [number, number] {
  return [
    radius * Math.cos(angle - Math.PI / 2),
    radius * Math.sin(angle - Math.PI / 2),
  ];
}

interface MindMapProps {
  onNodeClick: (
    nodeType: string,
    entityId?: number,
    personName?: string
  ) => void;
}

export function MindMap({ onNodeClick }: MindMapProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [data, setData] = useState<TreeNode | null>(null);

  useEffect(() => {
    fetch("/api/entities")
      .then((res) => res.json())
      .then(setData);
  }, []);

  useEffect(() => {
    if (!data || !svgRef.current) return;

    const svg = d3.select(svgRef.current);
    const width = svgRef.current.clientWidth;
    const height = svgRef.current.clientHeight;
    const cx = width / 2;
    const cy = height / 2;
    const radius = Math.min(width, height) / 2 - 120;

    // Clear previous render
    svg.selectAll("*").remove();

    const g = svg.append("g");

    // Tree layout: x = angle [0..2PI], y = distance from center
    const tree = d3
      .tree<TreeNode>()
      .size([2 * Math.PI, radius])
      .separation((a, b) => (a.parent === b.parent ? 1 : 2) / a.depth);

    const root = d3.hierarchy(data);
    tree(root);

    // --- Links ---
    const linkGenerator = d3
      .linkRadial<any, any>()
      .angle((d: any) => d.x)
      .radius((d: any) => d.y);

    g.append("g")
      .attr("fill", "none")
      .selectAll("path")
      .data(root.links())
      .join("path")
      .attr("d", linkGenerator as any)
      .attr("stroke", (d) =>
        nodeColor(d.target as d3.HierarchyPointNode<TreeNode>)
      )
      .attr("stroke-width", (d) =>
        (d.target as d3.HierarchyPointNode<TreeNode>).data.nodeType ===
        "category"
          ? 1.5
          : 1
      )
      .attr("stroke-opacity", (d) =>
        (d.target as d3.HierarchyPointNode<TreeNode>).data.nodeType ===
        "person"
          ? 0.3
          : 0.5
      );

    // --- Nodes ---
    const node = g
      .append("g")
      .selectAll<SVGGElement, d3.HierarchyPointNode<TreeNode>>("g")
      .data(root.descendants())
      .join("g")
      .attr("transform", (d) => {
        if (d.data.nodeType === "root") return "translate(0, 0)";
        const [x, y] = radialPoint(d.x, d.y);
        return `translate(${x},${y})`;
      })
      .style("cursor", (d) =>
        d.data.nodeType === "entity" || d.data.nodeType === "person"
          ? "pointer"
          : "default"
      );

    // Circles
    node
      .append("circle")
      .attr("r", (d) => nodeRadius(d.data.nodeType))
      .attr("fill", (d) =>
        d.data.nodeType === "category" ? nodeColor(d) : "#1e293b"
      )
      .attr("stroke", (d) => nodeColor(d))
      .attr("stroke-width", (d) => (d.data.nodeType === "root" ? 2 : 1.5))
      .attr("opacity", (d) => (d.data.nodeType === "person" ? 0.7 : 0.9));

    // Tooltips (native browser tooltip via SVG title element)
    node.append("title").text((d) => d.data.name);

    // Root label (centered, two lines)
    node
      .filter((d) => d.data.nodeType === "root")
      .append("text")
      .attr("text-anchor", "middle")
      .attr("dy", "-0.2em")
      .attr("fill", "#e0e0e0")
      .attr("font-size", "10px")
      .attr("font-weight", "600")
      .attr("pointer-events", "none")
      .text("Armenia");

    node
      .filter((d) => d.data.nodeType === "root")
      .append("text")
      .attr("text-anchor", "middle")
      .attr("dy", "1em")
      .attr("fill", "#e0e0e0")
      .attr("font-size", "10px")
      .attr("font-weight", "600")
      .attr("pointer-events", "none")
      .text("Innovation");

    // Non-root labels (positioned to the side of node)
    node
      .filter((d) => d.data.nodeType !== "root")
      .append("text")
      .attr("dy", "0.31em")
      .attr("x", (d) => {
        const r = nodeRadius(d.data.nodeType);
        return d.x < Math.PI ? r + 4 : -(r + 4);
      })
      .attr("text-anchor", (d) => (d.x < Math.PI ? "start" : "end"))
      .attr("fill", (d) => {
        switch (d.data.nodeType) {
          case "category":
            return "#fff";
          case "person":
            return "#888";
          default:
            return "#e0e0e0";
        }
      })
      .attr("font-size", (d) => {
        switch (d.data.nodeType) {
          case "category":
            return "11px";
          case "entity":
            return "10px";
          case "person":
            return "8px";
          default:
            return "10px";
        }
      })
      .attr("font-weight", (d) =>
        d.data.nodeType === "category" ? "600" : "400"
      )
      .attr("pointer-events", "none")
      .text((d) => d.data.name);

    // --- Hover glow on interactive nodes ---
    node
      .filter(
        (d) => d.data.nodeType === "entity" || d.data.nodeType === "person"
      )
      .on("mouseenter", function (_event, d) {
        d3.select(this)
          .select("circle")
          .transition()
          .duration(200)
          .attr("filter", `drop-shadow(0 0 8px ${nodeColor(d)})`);
      })
      .on("mouseleave", function () {
        d3.select(this)
          .select("circle")
          .transition()
          .duration(200)
          .attr("filter", null);
      });

    // --- Click handler ---
    node.on("click", (event, d) => {
      event.stopPropagation();
      if (d.data.nodeType === "entity") {
        onNodeClick("entity", d.data.entityId);
      } else if (d.data.nodeType === "person") {
        onNodeClick("person", d.data.entityId, d.data.name);
      } else if (d.data.nodeType === "root") {
        svg
          .transition()
          .duration(750)
          .call(zoom.transform, d3.zoomIdentity.translate(cx, cy));
      }
    });

    // --- Zoom and Pan ---
    const zoom = d3
      .zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.3, 5])
      .on("zoom", (event) => {
        g.attr("transform", event.transform.toString());
      });

    svg.call(zoom);
    // Center the tree initially
    svg.call(zoom.transform, d3.zoomIdentity.translate(cx, cy));
  }, [data, onNodeClick]);

  return (
    <svg
      ref={svgRef}
      className="w-full h-full"
      style={{ background: "#0f1117" }}
    />
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/mind-map.tsx
git commit -m "feat: add D3 radial tree mind map component with zoom and pan"
```

---

### Task 6: Main Page, Layout, and Visual Verification

**Files:**
- Modify: src/app/layout.tsx, src/app/globals.css
- Replace: src/app/page.tsx

- [ ] **Step 1: Update layout.tsx**

Replace src/app/layout.tsx:

```tsx
// src/app/layout.tsx
import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Armenia Innovation Ecosystem",
  description: "Interactive mind map of the Armenian innovation ecosystem",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className={`${inter.className} bg-[#0f1117]`}>{children}</body>
    </html>
  );
}
```

- [ ] **Step 2: Append custom styles to globals.css**

Add at the end of src/app/globals.css (keep the existing Tailwind import at the top):

```css
body {
  margin: 0;
  padding: 0;
  overflow: hidden;
}
```

- [ ] **Step 3: Create page.tsx**

Replace src/app/page.tsx:

```tsx
// src/app/page.tsx
"use client";

import { useState, useCallback } from "react";
import { MindMap } from "@/components/mind-map";
import { DetailPanel } from "@/components/detail-panel";
import type { EntityDetail } from "@/lib/types";

const CATEGORY_COLORS: Record<string, string> = {
  Startups: "#3b82f6",
  "VCs / Investment": "#8b5cf6",
  Accelerators: "#f59e0b",
  Government: "#ef4444",
  Academia: "#10b981",
  NGOs: "#ec4899",
};

export default function Home() {
  const [selectedEntity, setSelectedEntity] = useState<EntityDetail | null>(
    null
  );
  const [selectedPerson, setSelectedPerson] = useState<string | null>(null);

  const handleNodeClick = useCallback(
    async (nodeType: string, entityId?: number, personName?: string) => {
      if (!entityId) return;
      const res = await fetch(`/api/entities/${entityId}`);
      if (!res.ok) return;
      const entity: EntityDetail = await res.json();
      setSelectedEntity(entity);
      setSelectedPerson(nodeType === "person" ? (personName ?? null) : null);
    },
    []
  );

  const handleClose = useCallback(() => {
    setSelectedEntity(null);
    setSelectedPerson(null);
  }, []);

  const handleSelectEntity = useCallback(async (entityId: number) => {
    const res = await fetch(`/api/entities/${entityId}`);
    if (!res.ok) return;
    const entity: EntityDetail = await res.json();
    setSelectedEntity(entity);
    setSelectedPerson(null);
  }, []);

  return (
    <div className="flex h-screen">
      {/* Map area */}
      <div className="flex-1 relative min-w-0">
        {/* Header overlay */}
        <div
          className="absolute top-0 left-0 right-0 p-5 z-10 pointer-events-none"
          style={{
            background:
              "linear-gradient(180deg, rgba(15,17,23,0.95) 0%, transparent 100%)",
          }}
        >
          <h1 className="text-lg font-semibold text-white">
            Armenia Innovation Ecosystem
          </h1>
          <p className="text-sm text-[#888] mt-1">
            Click any node to view details. Scroll to zoom. Drag to pan.
          </p>
        </div>

        <MindMap onNodeClick={handleNodeClick} />

        {/* Legend */}
        <div className="absolute bottom-5 left-5 bg-[#161822]/90 border border-[#252838] rounded-lg p-3 z-10">
          <h4 className="text-[11px] uppercase tracking-wider text-[#666] mb-2">
            Categories
          </h4>
          <div className="space-y-1">
            {Object.entries(CATEGORY_COLORS).map(([name, color]) => (
              <div
                key={name}
                className="flex items-center gap-2 text-xs text-[#aaa]"
              >
                <div
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: color }}
                />
                {name}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Detail panel */}
      <DetailPanel
        entity={selectedEntity}
        personName={selectedPerson}
        onClose={handleClose}
        onSelectEntity={handleSelectEntity}
      />
    </div>
  );
}
```

- [ ] **Step 4: Start dev server and verify visually**

```bash
bun dev
```

Open http://localhost:3000 in a browser. Verify:

1. Radial tree renders with center "Armenia Innovation" node
2. Six colored category nodes radiate outward with labels
3. Entity and person nodes branch from categories
4. Scroll zoom works (0.3x to 5x range)
5. Click-drag pans the view
6. Click an entity node: detail panel slides in on right with all fields
7. Click a person node: panel shows person name and "Affiliated with" link
8. Click "Affiliated with" link: panel switches to entity view
9. Close button dismisses the panel
10. Click center node: zoom resets to initial view
11. Legend visible in bottom-left with all 6 category colors
12. Hover glow effect on entity and person nodes

- [ ] **Step 5: Commit**

```bash
git add src/app/ src/components/
git commit -m "feat: wire up main page with mind map, detail panel, and legend"
```

---

## Post-Implementation Notes

- **Label overlap**: If labels overlap at certain zoom levels, adjust the `separation()` multiplier in `d3.tree().separation()` or increase the `radius` value (currently `min(width,height)/2 - 120`).
- **Next step (v2)**: Replace dummy data with Notion API integration. Add search/filter. Add URL-based navigation to specific entities.

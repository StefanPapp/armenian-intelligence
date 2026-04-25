# Armenia Innovation Ecosystem Mind Map — Design Spec

## Purpose

Interactive mind map visualization of the Armenia Innovation Ecosystem. Data originates from a Notion database and is stored locally in SQLite. The map shows a radial tree: center hub → field categories → entities (by name) → affiliated people. Clicking any node opens a side panel with full entity details.

## Data Model

### SQLite Schema

**`entities` table:**

| Column | Type | Notes |
|---|---|---|
| `id` | INTEGER PRIMARY KEY | Auto-increment |
| `name` | TEXT NOT NULL | Entity name (unique) |
| `category` | TEXT NOT NULL | Single-select: e.g. "Startups", "VCs", "Accelerators", "Government", "Academia", "NGOs" |
| `role` | TEXT | Free-text role description |
| `relevance` | TEXT | "High", "Medium", or "Low" |
| `tags` | TEXT | JSON array of strings (multiselect) |
| `tracking` | TEXT | Status value, e.g. "Active", "Watching", "Inactive" |
| `website` | TEXT | URL |
| `notes` | TEXT | Free-text notes |
| `last_verified` | TEXT | ISO 8601 date string |

**`affiliated_people` table:**

| Column | Type | Notes |
|---|---|---|
| `id` | INTEGER PRIMARY KEY | Auto-increment |
| `entity_id` | INTEGER NOT NULL | FK → entities.id |
| `name` | TEXT NOT NULL | Person name |

Affiliated people are normalized into their own table (one-to-many from entities).

### Dummy Data (v1)

Seed with ~15 entities across 6 categories, each with 1–3 affiliated people. Categories:

- Startups (PicsArt, Krisp, Sololearn)
- VCs / Investment (Granatus Ventures, SmartGate VC)
- Accelerators (HIVE, FAST Foundation)
- Government (EIF Armenia, Ministry of HTI)
- Academia (AUA, YSU CS Department)
- NGOs (TUMO, Birthright Armenia)

All field values are dummy/placeholder data for v1.

## Architecture

### Tech Stack

- **Next.js 16** (App Router, Server Components)
- **SQLite** via `better-sqlite3` (synchronous, server-side only)
- **D3.js** for radial tree rendering (client component)
- **Tailwind CSS** for styling
- **TypeScript** throughout

### Project Structure

```
src/
  app/
    layout.tsx          # Root layout with Tailwind
    page.tsx            # Main page — renders MindMap
    api/
      entities/
        route.ts        # GET — returns all entities with affiliated people
      entities/[id]/
        route.ts        # GET — returns single entity with full details
  components/
    mind-map.tsx        # "use client" — D3 radial tree canvas
    detail-panel.tsx    # "use client" — side panel for selected node
  lib/
    db.ts               # SQLite connection + query helpers
    seed.ts             # Seed script for dummy data
    types.ts            # TypeScript types
db/
  ecosystem.db          # SQLite database file (gitignored)
  seed.sql              # SQL seed script
```

### Data Flow

1. Page loads → `MindMap` component mounts
2. Client fetches `GET /api/entities` → returns all entities grouped by category, with affiliated people names
3. D3 builds radial tree from the hierarchical data
4. User clicks a node → client fetches `GET /api/entities/[id]` → `DetailPanel` slides in with full info
5. User clicks close or another node → panel updates or closes

## Visualization

### Radial Tree Layout

- **Center node**: "Armenia Innovation Ecosystem" hub
- **Level 1 (categories)**: 6 category nodes radiating from center, each with a distinct color
- **Level 2 (entities)**: Entity nodes branching from their category
- **Level 3 (people)**: Person nodes branching from their entity

### Node Styling

| Level | Radius | Stroke | Label |
|---|---|---|---|
| Center | 32px | Blue, 2px | "Armenia Innovation" |
| Category | 22px | Category color, filled | Category name |
| Entity | 14–16px | Category color, dark fill | Entity name |
| Person | 8px | Category color, dark fill | Person name (small) |

### Category Colors

| Category | Color |
|---|---|
| Startups | `#3b82f6` (blue) |
| VCs / Investment | `#8b5cf6` (purple) |
| Accelerators | `#f59e0b` (amber) |
| Government | `#ef4444` (red) |
| Academia | `#10b981` (emerald) |
| NGOs | `#ec4899` (pink) |

### Interactions

- **Click entity or person node**: Opens detail panel on the right.
- **Click category node**: No panel — categories are structural only.
- **Click center node**: Resets zoom/pan to fit the full tree.
- **Zoom**: Mouse scroll to zoom in/out
- **Pan**: Click and drag on empty space
- **Hover**: Node highlights with glow effect, tooltip with name

### Legend

Fixed-position legend in bottom-left showing category → color mapping.

## Detail Panel

380px wide side panel, slides in from right when a node is clicked.

### Panel Content (for entity nodes)

- **Header**: Entity name + category badge (colored)
- **Close button**: × in top-right
- **Fields displayed** (in order):
  1. Role — text
  2. Relevance — colored indicator (green=High, amber=Medium, gray=Low)
  3. Website — clickable link
  4. Tags — pill badges
  5. Tracking — status badge
  6. Last Verified — formatted date
  7. Notes — text block
  8. Affiliated People — list with avatar initials

### Panel Content (for person nodes)

- Person name as header
- "Affiliated with: [Entity Name]" link back to entity
- Placeholder for future person-specific fields

## Behavior Details

- Page renders with the full radial tree visible and all branches expanded, zoomed to fit
- Panel starts closed (mind map takes full width)
- When panel opens, mind map area shrinks to accommodate (no overlay)
- Only one panel open at a time
- Browser back button does not interact with panel state (v1)
- No search/filter in v1

## Out of Scope (v1)

- Notion API integration (data is seeded manually)
- Search and filtering
- Editing entities from the UI
- Authentication
- Responsive/mobile layout
- URL-based navigation to specific entities

# Ecosystem Chatbot — Design Spec

## Purpose

Add a conversational chatbot to the Armenia Innovation Ecosystem mind map. Users chat naturally; the chatbot detects mentions of ecosystem entities (startups, VCs, accelerators, etc.), extracts structured data, asks for confirmation, and saves them to the SQLite database. The mind map refreshes to show newly added entities.

## Architecture

### Tech Stack Additions

- **AI SDK** (`ai`, `@ai-sdk/react`) — streaming chat UI + server-side tool calling
- **Anthropic Provider** (`@ai-sdk/anthropic`) — Claude as the LLM
- **Zod** — tool input schema validation
- **Environment variable**: `ANTHROPIC_API_KEY`

### New Files

| File | Responsibility |
|---|---|
| `src/app/api/chat/route.ts` | POST route handler — `streamText` with Claude + `add_entity` tool |
| `src/components/chat-popover.tsx` | `"use client"` — floating button + popover chat window |
| `src/lib/mutations.ts` | `insertEntity(db, data)` — inserts entity + affiliated people into SQLite |

### Modified Files

| File | Change |
|---|---|
| `src/app/page.tsx` | Render `ChatPopover`, manage `refreshKey` state, pass `onEntityAdded` callback |
| `src/components/mind-map.tsx` | Accept `refreshKey` prop; re-fetch `/api/entities` when it changes |
| `src/lib/types.ts` | Add `NewEntityInput` type for the tool schema |

## Data Flow

1. User opens chat popover (floating button, bottom-right)
2. User types a message describing an entity: *"I met a new startup called DataFlow AI, they do data pipeline automation. Founded by Ara Petrosyan."*
3. `POST /api/chat` sends messages to Claude with the system prompt
4. Claude recognizes entity information → responds with a summary asking for confirmation (does NOT call the tool yet)
5. User confirms: *"yes, add it"*
6. Claude calls `add_entity` tool → `insertEntity()` writes to SQLite → tool returns success message
7. Claude responds: *"Added DataFlow AI to the ecosystem map!"*
8. The chat component calls `onEntityAdded()` callback when it detects a tool result from `add_entity`
9. Page bumps `refreshKey` → `MindMap` re-fetches from `/api/entities` → new entity appears on the map

## API Route: POST /api/chat

### Handler

```
streamText({
  model: anthropic("claude-sonnet-4-20250514"),
  system: SYSTEM_PROMPT,
  messages: convertToModelMessages(messages),
  tools: { add_entity },
  stopWhen: stepCountIs(3),
})
return result.toUIMessageStreamResponse()
```

### Tool: `add_entity`

**Description:** Add a new entity to the Armenia Innovation Ecosystem database.

**Input Schema (Zod):**

| Field | Type | Required |
|---|---|---|
| `name` | string | yes |
| `category` | string | yes |
| `role` | string | no |
| `relevance` | enum("High", "Medium", "Low") | no, defaults to "Medium" |
| `tags` | string[] | no, defaults to [] |
| `website` | string | no |
| `notes` | string | no |
| `affiliatedPeople` | string[] | no, defaults to [] |

**Execute function:**
1. Call `insertEntity(db, data)` from `src/lib/mutations.ts`
2. Return `{ success: true, message: "Added {name} to {category}", entityId: number }`
3. On duplicate name, return `{ success: false, message: "Entity {name} already exists" }`

## System Prompt

```
You are an assistant for the Armenia Innovation Ecosystem Map — an interactive visualization of startups, VCs, accelerators, government bodies, academic institutions, and NGOs in the Armenian tech and innovation space.

Your role:
1. Help users explore and understand the ecosystem
2. When users mention organizations, people, or entities related to the Armenian innovation ecosystem, extract structured information

When you detect a potential entity to add:
- Summarize what you found: name, category, role, affiliated people, and any other details
- Ask the user to confirm before adding
- ONLY call the add_entity tool after the user explicitly confirms (e.g., "yes", "add it", "looks good")
- NEVER call add_entity without user confirmation

Existing categories: Startups, VCs / Investment, Accelerators, Government, Academia, NGOs.
You may suggest a new category if the entity does not fit any of these.

When extracting:
- Name: the organization's official name
- Category: best-fit category from above, or suggest a new one
- Role: a brief description of what the organization does
- Relevance: High (major player), Medium (notable), or Low (minor/emerging)
- Tags: relevant keywords (e.g., "AI/ML", "EdTech", "Diaspora")
- Website: if mentioned or known
- Notes: any additional context the user shared
- Affiliated People: names of founders, leaders, or key people mentioned

Keep responses concise and conversational.
```

## New Type: NewEntityInput

```typescript
export interface NewEntityInput {
  name: string;
  category: string;
  role?: string;
  relevance?: "High" | "Medium" | "Low";
  tags?: string[];
  website?: string;
  notes?: string;
  affiliatedPeople?: string[];
}
```

## Mutations: insertEntity()

```typescript
function insertEntity(db: Database, data: NewEntityInput): { entityId: number } | { error: string }
```

- Inserts into `entities` table with all fields
- Inserts each person into `affiliated_people` table
- Uses a transaction
- Sets `last_verified` to today's date
- Sets `tracking` to "Active"
- Returns the new entity ID on success
- Returns error message if `name` is a duplicate (UNIQUE constraint)

## Chat Popover UI

### Floating Button
- Fixed position, bottom-right corner (`bottom-5 right-5`)
- 48px circular button with a chat/message icon
- Dark theme matching the app (`bg-[#252838]` with blue accent)
- Does not overlap the legend (which is bottom-left)

### Popover Window
- 400px wide, 500px tall
- Positioned above the floating button
- Dark theme (`bg-[#161822]`, matching the detail panel)
- Three sections:
  - **Header**: "Ecosystem Assistant" title + close button
  - **Messages area**: scrollable, auto-scrolls to bottom on new messages
  - **Input area**: text input + send button

### Message Rendering
- **User messages**: right-aligned, blue-ish background
- **Assistant messages**: left-aligned, dark background
- **Tool results**: rendered inline as a styled card showing what was added (entity name, category)
- Messages display `part.type === "text"` as text, `part.type === "tool-add_entity"` as a success/error card

### Behavior
- Popover opens/closes on button click
- Click outside does NOT close (prevents accidental loss of chat context)
- Chat state persists while popover is closed (messages stay in `useChat` state)
- Input auto-focuses when popover opens

## Mind Map Refresh

The `MindMap` component currently fetches data in a `useEffect` with `[data, onNodeClick]` dependencies. To support refresh:

- Add a `refreshKey` prop (number)
- Add `refreshKey` to the fetch `useEffect` dependency array
- When `refreshKey` changes, re-fetch `/api/entities` and re-render the tree

In `page.tsx`:
- Add `const [refreshKey, setRefreshKey] = useState(0)`
- Pass `refreshKey` to `MindMap`
- Pass `onEntityAdded={() => setRefreshKey(k => k + 1)}` to `ChatPopover`

## Environment Variable

`ANTHROPIC_API_KEY` must be set in `.env.local` (gitignored). The API route reads it via the Anthropic provider's default behavior.

## Out of Scope (v1)

- Chat history persistence (messages are in-memory only, lost on page refresh)
- Editing or deleting entities via chat
- Uploading documents/files for entity extraction
- Voice input
- Rate limiting on the chat API

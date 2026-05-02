import { anthropic } from "@ai-sdk/anthropic";
import {
  streamText,
  convertToModelMessages,
  UIMessage,
  tool,
  stepCountIs,
} from "ai";
import { z } from "zod";
import FirecrawlApp from "@mendable/firecrawl-js";
import { getDb } from "@/lib/db";
import { seedDatabase } from "@/lib/seed";
import {
  insertEntity,
  deleteEntity,
  updateEntity,
  addPersonToEntity,
  removePersonFromEntity,
  renameEntity,
  renamePerson,
  undoLastAction,
} from "@/lib/mutations";

const SYSTEM_PROMPT = `You are an assistant for the Armenia Innovation Ecosystem Map — an interactive visualization of startups, VCs, accelerators, government bodies, academic institutions, and NGOs in the Armenian tech and innovation space.

Your capabilities:
1. Help users explore and understand the ecosystem
2. Search the web for information about organizations, people, and the Armenian tech ecosystem
3. Add new entities (organizations) to the map
4. Delete entities from the map
5. Update existing entity details (category, role, relevance, tags, website, notes, tracking status)
6. Add/remove people to/from existing entities
7. Rename entities or people to fix typos
8. Undo the last action

IMPORTANT RULES:
- Execute changes IMMEDIATELY when the user asks. Do NOT ask for confirmation.
- After executing, briefly state what you did. The user can say "undo" to reverse it.
- When the user mentions an entity or person, extract all available information and act on it right away.
- If the user says "undo", call the undo tool to reverse the last action.
- When you need more information about an organization or person (e.g. team members, leadership, website), use the web_search tool to look it up. Do NOT say you can't browse the internet — you CAN search the web.
- After searching, use the results to add people, update entities, etc. without asking.

Existing categories: Startups, VCs / Investment, Accelerators, Government, Academia, NGOs.
You may create a new category if the entity does not fit any of these.

When extracting entity information, fill in as many fields as you can:
- Name, Category, Role, Relevance (High/Medium/Low), Tags, Website, Notes, Affiliated People

Keep responses concise. State what you did, not what you're about to do.`;

export async function POST(req: Request) {
  const { messages }: { messages: UIMessage[] } = await req.json();

  const db = await getDb();
  await seedDatabase(db);

  const result = streamText({
    model: anthropic("claude-sonnet-4-20250514"),
    system: SYSTEM_PROMPT,
    messages: await convertToModelMessages(messages),
    tools: {
      add_entity: tool({
        description:
          "Add a new entity to the ecosystem database. ONLY call after user confirms.",
        inputSchema: z.object({
          name: z.string().describe("The entity's official name"),
          category: z.string().describe("Category name"),
          role: z.string().optional().describe("What the entity does"),
          relevance: z
            .enum(["High", "Medium", "Low"])
            .optional()
            .default("Medium"),
          tags: z.array(z.string()).optional().default([]),
          website: z.string().optional(),
          notes: z.string().optional(),
          affiliatedPeople: z
            .array(z.string())
            .optional()
            .default([])
            .describe("Names of key people"),
        }),
        execute: async (data) => {
          const result = await insertEntity(db, {
            name: data.name,
            category: data.category,
            role: data.role,
            relevance: data.relevance as "High" | "Medium" | "Low" | undefined,
            tags: data.tags,
            website: data.website,
            notes: data.notes,
            affiliatedPeople: data.affiliatedPeople,
          });
          if ("error" in result) {
            return { success: false, message: result.error };
          }
          return {
            success: true,
            message: `Added ${data.name} to ${data.category}`,
            entityId: result.entityId,
          };
        },
      }),

      delete_entity: tool({
        description:
          "Delete an entity from the ecosystem database. ONLY call after user confirms.",
        inputSchema: z.object({
          name: z.string().describe("Exact name of the entity to delete"),
        }),
        execute: async ({ name }) => {
          const result = await deleteEntity(db, name);
          if ("error" in result) {
            return { success: false, message: result.error };
          }
          return { success: true, message: `Deleted ${name}` };
        },
      }),

      update_entity: tool({
        description:
          "Update fields on an existing entity. ONLY call after user confirms.",
        inputSchema: z.object({
          name: z
            .string()
            .describe("Exact name of the entity to update"),
          category: z.string().optional(),
          role: z.string().optional(),
          relevance: z.enum(["High", "Medium", "Low"]).optional(),
          tags: z.array(z.string()).optional(),
          website: z.string().optional(),
          notes: z.string().optional(),
          tracking: z
            .enum(["Active", "Watching", "Inactive"])
            .optional(),
        }),
        execute: async ({ name, ...updates }) => {
          const result = await updateEntity(db, name, updates);
          if ("error" in result) {
            return { success: false, message: result.error };
          }
          return {
            success: true,
            message: `Updated ${name}`,
          };
        },
      }),

      add_person: tool({
        description:
          "Add a person to an existing entity. ONLY call after user confirms.",
        inputSchema: z.object({
          entityName: z
            .string()
            .describe("Exact name of the entity"),
          personName: z
            .string()
            .describe("Full name of the person to add"),
        }),
        execute: async ({ entityName, personName }) => {
          const result = await addPersonToEntity(db, entityName, personName);
          if ("error" in result) {
            return { success: false, message: result.error };
          }
          return {
            success: true,
            message: `Added ${personName} to ${entityName}`,
          };
        },
      }),

      remove_person: tool({
        description:
          "Remove a person from an entity. ONLY call after user confirms.",
        inputSchema: z.object({
          entityName: z
            .string()
            .describe("Exact name of the entity"),
          personName: z
            .string()
            .describe("Full name of the person to remove"),
        }),
        execute: async ({ entityName, personName }) => {
          const result = await removePersonFromEntity(db, entityName, personName);
          if ("error" in result) {
            return { success: false, message: result.error };
          }
          return {
            success: true,
            message: `Removed ${personName} from ${entityName}`,
          };
        },
      }),

      rename_entity: tool({
        description:
          "Rename an entity to fix a typo or update its name. ONLY call after user confirms.",
        inputSchema: z.object({
          oldName: z.string().describe("Current name of the entity"),
          newName: z.string().describe("Corrected/new name"),
        }),
        execute: async ({ oldName, newName }) => {
          const result = await renameEntity(db, oldName, newName);
          if ("error" in result) {
            return { success: false, message: result.error };
          }
          return {
            success: true,
            message: `Renamed "${oldName}" to "${newName}"`,
          };
        },
      }),

      rename_person: tool({
        description:
          "Rename a person affiliated with an entity to fix a typo.",
        inputSchema: z.object({
          entityName: z.string().describe("Name of the entity the person belongs to"),
          oldName: z.string().describe("Current name of the person"),
          newName: z.string().describe("Corrected/new name"),
        }),
        execute: async ({ entityName, oldName, newName }) => {
          const result = await renamePerson(db, entityName, oldName, newName);
          if ("error" in result) {
            return { success: false, message: result.error };
          }
          return {
            success: true,
            message: `Renamed "${oldName}" to "${newName}" in ${entityName}`,
          };
        },
      }),

      undo: tool({
        description:
          "Undo the last mutation action. Call when the user says 'undo'.",
        inputSchema: z.object({}),
        execute: async () => {
          const result = await undoLastAction(db);
          if ("error" in result) {
            return { success: false, message: result.error };
          }
          return { success: true, message: result.message };
        },
      }),

      web_search: tool({
        description:
          "Search the web for information about organizations, people, the Armenian tech ecosystem, or anything else. Use this whenever you need to look up facts, find team members, discover websites, or research entities.",
        inputSchema: z.object({
          query: z
            .string()
            .describe(
              "Search query, e.g. 'FAST Foundation Armenia team members' or 'Krisp AI founders LinkedIn'"
            ),
        }),
        execute: async ({ query }) => {
          const firecrawlKey = process.env.FIRECRAWL_API_KEY;
          if (!firecrawlKey) {
            return {
              success: false,
              message: "FIRECRAWL_API_KEY not configured",
            };
          }

          const firecrawl = new FirecrawlApp({ apiKey: firecrawlKey });
          const searchResult = await firecrawl.search(query, { limit: 5 });
          const raw = searchResult as any;
          const results: any[] =
            raw.web ?? raw.data ?? (Array.isArray(raw) ? raw : []);

          if (results.length === 0) {
            return { success: false, message: "No results found" };
          }

          return {
            success: true,
            results: results.map((r: any) => ({
              title: r.title ?? "",
              url: r.url ?? "",
              description: r.description ?? "",
              content: (r.markdown ?? "").slice(0, 500),
            })),
          };
        },
      }),
    },
    stopWhen: stepCountIs(5),
  });

  return result.toUIMessageStreamResponse();
}

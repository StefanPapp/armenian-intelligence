import { anthropic } from "@ai-sdk/anthropic";
import {
  streamText,
  convertToModelMessages,
  UIMessage,
  tool,
  stepCountIs,
} from "ai";
import { z } from "zod";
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
2. Add new entities (organizations) to the map
3. Delete entities from the map
4. Update existing entity details (category, role, relevance, tags, website, notes, tracking status)
5. Add/remove people to/from existing entities
6. Rename entities or people to fix typos
7. Undo the last action

IMPORTANT RULES:
- Execute changes IMMEDIATELY when the user asks. Do NOT ask for confirmation.
- After executing, briefly state what you did. The user can say "undo" to reverse it.
- When the user mentions an entity or person, extract all available information and act on it right away.
- If the user says "undo", call the undo tool to reverse the last action.

Existing categories: Startups, VCs / Investment, Accelerators, Government, Academia, NGOs.
You may create a new category if the entity does not fit any of these.

When extracting entity information, fill in as many fields as you can:
- Name, Category, Role, Relevance (High/Medium/Low), Tags, Website, Notes, Affiliated People

Keep responses concise. State what you did, not what you're about to do.`;

export async function POST(req: Request) {
  const { messages }: { messages: UIMessage[] } = await req.json();

  const db = getDb();
  seedDatabase(db);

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
          const result = insertEntity(db, {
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
          const result = deleteEntity(db, name);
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
          const result = updateEntity(db, name, updates);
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
          const result = addPersonToEntity(db, entityName, personName);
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
          const result = removePersonFromEntity(db, entityName, personName);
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
          const result = renameEntity(db, oldName, newName);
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
          const result = renamePerson(db, entityName, oldName, newName);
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
          const result = undoLastAction(db);
          if ("error" in result) {
            return { success: false, message: result.error };
          }
          return { success: true, message: result.message };
        },
      }),
    },
    stopWhen: stepCountIs(3),
  });

  return result.toUIMessageStreamResponse();
}

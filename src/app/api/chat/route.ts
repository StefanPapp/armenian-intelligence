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
import { insertEntity } from "@/lib/mutations";

const SYSTEM_PROMPT = `You are an assistant for the Armenia Innovation Ecosystem Map — an interactive visualization of startups, VCs, accelerators, government bodies, academic institutions, and NGOs in the Armenian tech and innovation space.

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

Keep responses concise and conversational.`;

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
          "Add a new entity to the Armenia Innovation Ecosystem database. ONLY call this after the user explicitly confirms they want to add the entity.",
        inputSchema: z.object({
          name: z.string().describe("The entity's official name"),
          category: z
            .string()
            .describe(
              "Category: Startups, VCs / Investment, Accelerators, Government, Academia, NGOs, or a new category"
            ),
          role: z
            .string()
            .optional()
            .describe("Brief description of what the entity does"),
          relevance: z
            .enum(["High", "Medium", "Low"])
            .optional()
            .default("Medium")
            .describe("High = major player, Medium = notable, Low = emerging"),
          tags: z
            .array(z.string())
            .optional()
            .default([])
            .describe("Relevant keywords"),
          website: z.string().optional().describe("Website URL if known"),
          notes: z
            .string()
            .optional()
            .describe("Additional context from conversation"),
          affiliatedPeople: z
            .array(z.string())
            .optional()
            .default([])
            .describe("Names of founders, leaders, or key people"),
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
    },
    stopWhen: stepCountIs(3),
  });

  return result.toUIMessageStreamResponse();
}

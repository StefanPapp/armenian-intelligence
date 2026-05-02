import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { seedDatabase } from "@/lib/seed";
import { anthropic } from "@ai-sdk/anthropic";
import { generateText, Output } from "ai";
import { z } from "zod";
import FirecrawlApp from "@mendable/firecrawl-js";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const numId = Number(id);

  if (Number.isNaN(numId)) {
    return NextResponse.json({ error: "Invalid ID" }, { status: 400 });
  }

  const db = await getDb();
  await seedDatabase(db);

  const personRows = await db.query<{
    id: number;
    name: string;
    entity_id: number;
    entity_name: string;
    category: string;
  }>(
    `SELECT ap.id, ap.name, ap.entity_id, e.name AS entity_name, e.category
     FROM affiliated_people ap
     JOIN entities e ON e.id = ap.entity_id
     WHERE ap.id = $1`,
    [numId]
  );
  const person = personRows[0];

  if (!person) {
    return NextResponse.json({ error: "Person not found" }, { status: 404 });
  }

  const firecrawlKey = process.env.FIRECRAWL_API_KEY;
  if (!firecrawlKey) {
    return NextResponse.json(
      { error: "FIRECRAWL_API_KEY not configured" },
      { status: 500 }
    );
  }

  const firecrawl = new FirecrawlApp({ apiKey: firecrawlKey });

  // Search for the person
  const query = `${person.name} ${person.entity_name} Armenia LinkedIn`;
  const searchResult = await firecrawl.search(query, { limit: 5 });
  // Firecrawl returns { web: [...] }
  const raw = searchResult as any;
  const resultArray: any[] = raw.web ?? raw.data ?? (Array.isArray(raw) ? raw : []);
  if (resultArray.length === 0) {
    return NextResponse.json(
      { error: "No search results found" },
      { status: 404 }
    );
  }

  // Combine search results into context for Claude
  const searchContext = resultArray
    .map(
      (r: any) =>
        `Title: ${r.title ?? ""}\nURL: ${r.url ?? ""}\nDescription: ${r.description ?? ""}\nContent: ${(r.markdown ?? "").slice(0, 1000)}`
    )
    .join("\n---\n");

  // Use Claude to extract structured info from search results
  const { output: object } = await generateText({
    model: anthropic("claude-sonnet-4-20250514"),
    output: Output.object({
      schema: z.object({
        title: z
          .string()
          .nullable()
          .describe("Professional title or role, e.g. 'CEO & Co-founder'"),
        bio: z
          .string()
          .nullable()
          .describe("Brief professional bio, 2-3 sentences max"),
        linkedinUrl: z
          .string()
          .nullable()
          .describe("LinkedIn profile URL if found"),
      }),
    }),
    prompt: `Extract professional information about "${person.name}" who is affiliated with "${person.entity_name}" (${person.category}) in the Armenian innovation ecosystem.

Search results:
${searchContext}

Extract their professional title, a brief bio (2-3 sentences), and LinkedIn URL if available. Return null for any field you can't confidently determine.`,
  });

  const lookupUpdatedAt = new Date().toISOString();

  await db.query(
    `UPDATE affiliated_people
     SET title = $1, bio = $2, linkedin_url = $3, lookup_updated_at = $4
     WHERE id = $5`,
    [object.title, object.bio, object.linkedinUrl, lookupUpdatedAt, numId]
  );

  return NextResponse.json({
    id: numId,
    name: person.name,
    title: object.title,
    bio: object.bio,
    linkedinUrl: object.linkedinUrl,
    lookupUpdatedAt,
  });
}

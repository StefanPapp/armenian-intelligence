import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { seedDatabase } from "@/lib/seed";
import { getEntityTree } from "@/lib/queries";

export async function GET() {
  const db = await getDb();
  await seedDatabase(db);
  const tree = await getEntityTree(db);
  return NextResponse.json(tree);
}

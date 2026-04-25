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

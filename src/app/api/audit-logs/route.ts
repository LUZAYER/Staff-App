import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireApiRole } from "@/lib/auth";

export async function GET() {
  const auth = await requireApiRole(["super_admin", "admin"]);
  if (auth.error) return auth.error;

  const items = getDb()
    .prepare(`SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 200`)
    .all();

  return NextResponse.json({ items });
}

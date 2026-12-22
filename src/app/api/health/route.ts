import { NextResponse } from "next/server";
import { ensureBootstrapped } from "@/lib/bootstrap";
import { getDb } from "@/lib/db";

export async function GET() {
  ensureBootstrapped();
  const db = getDb();
  const members = (db.prepare(`SELECT COUNT(*) AS cnt FROM members WHERE deleted_at IS NULL`).get() as { cnt: number }).cnt;
  const posts = (db.prepare(`SELECT COUNT(*) AS cnt FROM news_posts`).get() as { cnt: number }).cnt;
  const transactions = (db.prepare(`SELECT COUNT(*) AS cnt FROM transactions`).get() as { cnt: number }).cnt;
  return NextResponse.json({
    status: "ok",
    database: "sqlite",
    counts: { members, posts, transactions },
  });
}

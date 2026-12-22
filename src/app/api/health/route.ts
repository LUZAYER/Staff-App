import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";

export async function GET() {
  const sb = getSupabaseAdmin();
  const [m, p, t] = await Promise.all([
    sb.from("members").select("*", { count: "exact", head: true }).is("deleted_at", null),
    sb.from("news_posts").select("*", { count: "exact", head: true }),
    sb.from("transactions").select("*", { count: "exact", head: true }),
  ]);

  return NextResponse.json({
    status: "ok",
    database: "supabase-postgresql",
    counts: {
      members: m.count ?? 0,
      posts: p.count ?? 0,
      transactions: t.count ?? 0,
    },
  });
}

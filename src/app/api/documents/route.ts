import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { hasRole, requireApiAuth } from "@/lib/auth";

export async function GET() {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;
  const sb = getSupabaseAdmin();

  let query = sb.from("documents").select("*").order("created_at", { ascending: false });
  if (hasRole(auth.user, ["super_admin", "admin", "accountant"])) {
    // all docs
  } else if (hasRole(auth.user, ["committee_member"])) {
    query = query.in("visibility", ["public", "members", "committee"]);
  } else {
    query = query.in("visibility", ["public", "members"]);
  }

  const { data } = await query;
  return NextResponse.json({ items: data || [] });
}

export async function POST() {
  return NextResponse.json(
    { error: "Connect a Supabase Storage bucket (documents) to enable cloud file uploads on Vercel." },
    { status: 501 }
  );
}

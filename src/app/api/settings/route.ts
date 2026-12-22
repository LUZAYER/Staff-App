import { NextRequest, NextResponse } from "next/server";
import { getSettingsMap } from "@/lib/db";
import { getSupabaseAdmin } from "@/lib/supabase";
import { logAudit, requireApiRole } from "@/lib/auth";

export async function GET() {
  const auth = await requireApiRole(["super_admin", "admin"]);
  if (auth.error) return auth.error;
  return NextResponse.json({ settings: await getSettingsMap() });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireApiRole(["super_admin"]);
  if (auth.error) return auth.error;
  const body = (await req.json()) as Record<string, string>;
  const rows = Object.entries(body)
    .filter(([k, v]) => typeof v === "string" && /^[a-z0-9_]+$/.test(k))
    .map(([key, value]) => ({ key, value, updated_at: new Date().toISOString() }));
  if (rows.length > 0) {
    await getSupabaseAdmin().from("system_settings").upsert(rows, { onConflict: "key" });
  }
  await logAudit({ actor: auth.user, action: "SETTINGS_UPDATED", entityType: "system_settings", details: { keys: rows.map((r) => r.key) } });
  return NextResponse.json({ ok: true, settings: await getSettingsMap() });
}

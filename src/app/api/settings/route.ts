import { NextRequest, NextResponse } from "next/server";
import { getDb, getSettingsMap } from "@/lib/db";
import { logAudit, requireApiRole } from "@/lib/auth";

export async function GET() {
  const auth = await requireApiRole(["super_admin", "admin"]);
  if (auth.error) return auth.error;
  return NextResponse.json({ settings: getSettingsMap() });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireApiRole(["super_admin"]);
  if (auth.error) return auth.error;

  const body = (await req.json()) as Record<string, string>;
  const db = getDb();
  const upsert = db.prepare(
    `INSERT INTO system_settings (key, value, updated_at) VALUES (?, ?, datetime('now'))
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
  );

  for (const [k, v] of Object.entries(body)) {
    if (typeof v === "string" && /^[a-z0-9_]+$/.test(k)) {
      upsert.run(k, v);
    }
  }

  logAudit({
    actor: auth.user,
    action: "SETTINGS_UPDATED",
    entityType: "system_settings",
    details: { keys: Object.keys(body) },
  });

  return NextResponse.json({ ok: true, settings: getSettingsMap() });
}

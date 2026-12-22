import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { logAudit, requireApiRole } from "@/lib/auth";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiRole(["super_admin", "admin", "committee_member"]);
  if (auth.error) return auth.error;
  const { id } = await context.params;
  const body = await req.json();
  await getSupabaseAdmin()
    .from("events")
    .update({ status: body.status, updated_at: new Date().toISOString() })
    .eq("id", Number(id));
  await logAudit({ actor: auth.user, action: "EVENT_UPDATED", entityType: "event", entityId: id, details: { status: body.status } });
  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiRole(["super_admin", "admin"]);
  if (auth.error) return auth.error;
  const { id } = await context.params;
  await getSupabaseAdmin().from("events").delete().eq("id", Number(id));
  await logAudit({ actor: auth.user, action: "EVENT_DELETED", entityType: "event", entityId: id });
  return NextResponse.json({ ok: true });
}

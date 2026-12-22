import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { logAudit, requireApiRole } from "@/lib/auth";
import { getMemberFinancialSummary } from "@/lib/finance";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiRole(["super_admin", "admin", "committee_member", "accountant"]);
  if (auth.error) return auth.error;
  const memberId = Number((await context.params).id);
  const sb = getSupabaseAdmin();

  const { data: member } = await sb
    .from("members")
    .select("*, departments(name_bn, name_en)")
    .eq("id", memberId)
    .is("deleted_at", null)
    .maybeSingle();

  if (!member) return NextResponse.json({ error: "Member not found" }, { status: 404 });
  const [finance, txRes, contribRes] = await Promise.all([
    getMemberFinancialSummary(memberId),
    sb.from("transactions").select("*, transaction_categories(name_bn, name_en)").eq("member_id", memberId).order("tx_date", { ascending: false }).limit(20),
    sb.from("member_contributions").select("*").eq("member_id", memberId).order("period_month", { ascending: false }).limit(24),
  ]);

  return NextResponse.json({ member, finance, transactions: txRes.data || [], contributions: contribRes.data || [] });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiRole(["super_admin", "admin"]);
  if (auth.error) return auth.error;
  const memberId = Number((await context.params).id);
  const body = await req.json();
  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (body.fullNameBn !== undefined) patch.full_name_bn = body.fullNameBn;
  if (body.fullNameEn !== undefined) patch.full_name_en = body.fullNameEn;
  if (body.status !== undefined) patch.status = body.status;
  if (body.phone !== undefined) patch.phone = body.phone;
  if (body.departmentId !== undefined) patch.department_id = Number(body.departmentId);
  await getSupabaseAdmin().from("members").update(patch).eq("id", memberId);
  await logAudit({ actor: auth.user, action: "MEMBER_UPDATED", entityType: "member", entityId: memberId, details: patch });
  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiRole(["super_admin"]);
  if (auth.error) return auth.error;
  const memberId = Number((await context.params).id);
  await getSupabaseAdmin().from("members").update({ deleted_at: new Date().toISOString(), status: "inactive" }).eq("id", memberId);
  await logAudit({ actor: auth.user, action: "MEMBER_SOFT_DELETED", entityType: "member", entityId: memberId });
  return NextResponse.json({ ok: true });
}

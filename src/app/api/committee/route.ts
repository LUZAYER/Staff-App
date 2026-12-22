import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { logAudit, requireApiAuth, requireApiRole } from "@/lib/auth";

export async function GET() {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;
  const { data } = await getSupabaseAdmin()
    .from("committee_members")
    .select("*")
    .eq("organization_id", auth.user.organizationId)
    .eq("is_active", true)
    .order("display_order", { ascending: true });
  return NextResponse.json({ items: data || [] });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiRole(["super_admin", "admin"]);
  if (auth.error) return auth.error;
  const body = await req.json();
  if (!body.fullNameBn || !body.fullNameEn || !body.positionBn || !body.positionEn) {
    return NextResponse.json({ error: "Name and position in BN/EN are required." }, { status: 400 });
  }
  const { data: inserted, error } = await getSupabaseAdmin()
    .from("committee_members")
    .insert({
      organization_id: auth.user.organizationId,
      full_name_bn: body.fullNameBn,
      full_name_en: body.fullNameEn,
      position_bn: body.positionBn,
      position_en: body.positionEn,
      department_bn: body.departmentBn || null,
      department_en: body.departmentEn || null,
      phone: body.phone || null,
      term_label: body.termLabel || "2025-2027",
      display_order: Number(body.displayOrder || 10),
    })
    .select("id")
    .single();
  if (error || !inserted) return NextResponse.json({ error: error?.message || "Failed" }, { status: 400 });
  await logAudit({ actor: auth.user, action: "COMMITTEE_MEMBER_ADDED", entityType: "committee_member", entityId: inserted.id });
  return NextResponse.json({ id: inserted.id }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireApiRole(["super_admin", "admin"]);
  if (auth.error) return auth.error;
  const id = Number(new URL(req.url).searchParams.get("id"));
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
  await getSupabaseAdmin().from("committee_members").update({ is_active: false }).eq("id", id);
  await logAudit({ actor: auth.user, action: "COMMITTEE_MEMBER_REMOVED", entityType: "committee_member", entityId: id });
  return NextResponse.json({ ok: true });
}

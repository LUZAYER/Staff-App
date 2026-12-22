import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { logAudit, requireApiRole } from "@/lib/auth";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiRole(["super_admin", "admin"]);
  if (auth.error) return auth.error;
  const appId = Number((await context.params).id);
  const body = await req.json();
  const status = body?.status as "approved" | "rejected" | "under_review";
  if (!["approved", "rejected", "under_review"].includes(status)) {
    return NextResponse.json({ error: "Invalid status" }, { status: 400 });
  }

  const sb = getSupabaseAdmin();
  const { data: app } = await sb.from("membership_applications").select("*").eq("id", appId).maybeSingle();
  if (!app) return NextResponse.json({ error: "Application not found" }, { status: 404 });

  await sb
    .from("membership_applications")
    .update({ status, review_notes: body?.reviewNotes || null, reviewed_by: auth.user.id, reviewed_at: new Date().toISOString() })
    .eq("id", appId);

  let createdMember = null;
  if (status === "approved") {
    const { count } = await sb.from("members").select("*", { count: "exact", head: true });
    const membershipId = `SKS-${new Date().getFullYear()}-${String((count ?? 0) + 1).padStart(3, "0")}`;
    const { data: m } = await sb
      .from("members")
      .insert({
        membership_id: membershipId,
        employee_id: app.employee_id,
        full_name_bn: app.full_name_bn,
        full_name_en: app.full_name_en,
        guardian_name: app.guardian_name,
        designation_bn: app.designation,
        designation_en: app.designation,
        department_id: app.department_id,
        workplace: app.workplace,
        phone: app.phone,
        present_address: app.present_address,
        permanent_address: app.permanent_address,
        joining_date: new Date().toISOString().slice(0, 10),
        membership_category: "regular",
        status: "active",
        emergency_contact_phone: app.emergency_contact,
        nominee_name: app.nominee_name,
        nominee_relation: app.nominee_relation,
      })
      .select("id")
      .single();
    if (m) createdMember = { memberId: m.id, membershipId };
  }

  await logAudit({ actor: auth.user, action: `MEMBERSHIP_APP_${status.toUpperCase()}`, entityType: "membership_application", entityId: appId });
  return NextResponse.json({ ok: true, createdMember });
}

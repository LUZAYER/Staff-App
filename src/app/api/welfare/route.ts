import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase";
import { createNotification, hasRole, logAudit, requireApiAuth } from "@/lib/auth";
import { generateRefCode } from "@/lib/utils";

const welfareSchema = z.object({
  category: z.enum(["financial_assistance", "medical_assistance", "emergency_support", "welfare_benefit", "complaint", "suggestion", "general_request"]),
  subject: z.string().min(3),
  description: z.string().min(10),
  requestedAmount: z.coerce.number().min(0).default(0),
});

export async function GET() {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;
  const sb = getSupabaseAdmin();

  if (hasRole(auth.user, ["super_admin", "admin", "committee_member", "accountant"])) {
    const { data } = await sb
      .from("welfare_applications")
      .select("*, members(membership_id, full_name_bn, full_name_en, phone)")
      .eq("organization_id", auth.user.organizationId)
      .order("created_at", { ascending: false });
    const items = (data || []).map((w) => {
      const m = Array.isArray(w.members) ? w.members[0] : w.members;
      return { ...w, membership_id: m?.membership_id ?? "", member_name_bn: m?.full_name_bn ?? "", member_name_en: m?.full_name_en ?? "" };
    });
    return NextResponse.json({ items });
  }

  if (!auth.user.memberId) return NextResponse.json({ items: [] });

  const { data } = await sb
    .from("welfare_applications")
    .select("id, app_id, member_id, category, subject, description, requested_amount, approved_amount, status, admin_response, reviewed_at, created_at, updated_at")
    .eq("member_id", auth.user.memberId)
    .order("created_at", { ascending: false });

  return NextResponse.json({ items: data || [] });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;
  if (!auth.user.memberId) {
    return NextResponse.json({ error: "Only registered members can submit welfare applications." }, { status: 403 });
  }

  const body = await req.json();
  const parsed = welfareSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid application input" }, { status: 400 });
  }

  const appId = generateRefCode("WLF");
  const d = parsed.data;
  const { data: inserted, error } = await getSupabaseAdmin()
    .from("welfare_applications")
    .insert({ organization_id: auth.user.organizationId, app_id: appId, member_id: auth.user.memberId, category: d.category, subject: d.subject, description: d.description, requested_amount: d.requestedAmount, status: "submitted" })
    .select("id")
    .single();

  if (error || !inserted) return NextResponse.json({ error: error?.message || "Failed" }, { status: 400 });

  await createNotification({
    type: "welfare",
    titleBn: `নতুন কল্যাণ আবেদন (${appId})`,
    titleEn: `New Welfare Request (${appId})`,
    messageBn: `${auth.user.fullNameBn}: ${d.subject}`,
    messageEn: `${auth.user.fullNameEn}: ${d.subject}`,
    linkUrl: "/admin/welfare",
    createdBy: auth.user.id,
  });

  await logAudit({ actor: auth.user, action: "WELFARE_APP_SUBMITTED", entityType: "welfare_application", entityId: appId });
  return NextResponse.json({ id: inserted.id, appId }, { status: 201 });
}

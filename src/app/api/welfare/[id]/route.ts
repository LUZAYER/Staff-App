import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { createNotification, logAudit, requireApiRole } from "@/lib/auth";
import { postFinancialTransaction } from "@/lib/finance";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiRole(["super_admin", "admin", "committee_member"]);
  if (auth.error) return auth.error;
  const numericId = Number((await context.params).id);
  const sb = getSupabaseAdmin();

  const { data: app } = await sb
    .from("welfare_applications")
    .select("*, members(user_id)")
    .eq("id", numericId)
    .maybeSingle();

  if (!app) return NextResponse.json({ error: "Application not found" }, { status: 404 });

  const body = await req.json();
  const nextStatus = body.status ?? app.status;
  const approvedAmount = body.approvedAmount !== undefined ? Math.max(0, Number(body.approvedAmount)) : Number(app.approved_amount || 0);
  const adminResponse = body.adminResponse !== undefined ? String(body.adminResponse) : app.admin_response;
  const internalNotes = body.internalNotes !== undefined ? String(body.internalNotes) : app.internal_notes;

  await sb
    .from("welfare_applications")
    .update({ status: nextStatus, approved_amount: approvedAmount, admin_response: adminResponse, internal_notes: internalNotes, reviewed_by: auth.user.id, reviewed_at: new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq("id", numericId);

  let disbursedTx = null;
  if (body.disburseNow && approvedAmount > 0 && nextStatus === "completed") {
    const { data: existingDisb } = await sb.from("welfare_disbursements").select("id").eq("application_id", numericId).maybeSingle();
    if (!existingDisb) {
      const [{ data: expCat }, { data: bankAcc }] = await Promise.all([
        sb.from("transaction_categories").select("id").eq("tx_type", "expense").limit(1).maybeSingle(),
        sb.from("financial_accounts").select("id").eq("account_type", "asset").limit(1).maybeSingle(),
      ]);
      if (expCat && bankAcc) {
        disbursedTx = await postFinancialTransaction({
          txDate: new Date().toISOString().slice(0, 10),
          txType: "expense",
          categoryId: Number(expCat.id),
          paymentAccountId: Number(bankAcc.id),
          memberId: Number(app.member_id),
          paymentMethod: body.paymentMethod || "bank",
          amount: approvedAmount,
          description: `Welfare disbursement (${app.app_id}) - ${app.subject}`,
          createdBy: auth.user.id,
        });
        await sb.from("welfare_disbursements").insert({
          application_id: numericId,
          member_id: app.member_id,
          amount: approvedAmount,
          disbursed_at: new Date().toISOString().slice(0, 10),
          transaction_id: disbursedTx.id,
          notes: adminResponse || null,
          created_by: auth.user.id,
        });
      }
    }
  }

  const mem = Array.isArray(app.members) ? app.members[0] : app.members;
  if (mem?.user_id) {
    await createNotification({
      type: "welfare",
      titleBn: `কল্যাণ আবেদনের আপডেট (${app.app_id})`,
      titleEn: `Welfare Request Updated (${app.app_id})`,
      messageBn: adminResponse || `আপনার আবেদনের বর্তমান অবস্থা: ${nextStatus}`,
      messageEn: adminResponse || `Your application status is now: ${nextStatus}`,
      linkUrl: "/member/welfare",
      recipientUserIds: [Number(mem.user_id)],
      createdBy: auth.user.id,
    });
  }

  await logAudit({ actor: auth.user, action: "WELFARE_APP_UPDATED", entityType: "welfare_application", entityId: app.app_id, details: { status: nextStatus, approvedAmount } });
  return NextResponse.json({ ok: true, disbursedTx });
}

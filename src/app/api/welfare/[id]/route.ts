import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { createNotification, logAudit, requireApiRole } from "@/lib/auth";
import { postFinancialTransaction } from "@/lib/finance";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiRole(["super_admin", "admin", "committee_member"]);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const numericId = Number(id);
  const db = getDb();

  const app = db
    .prepare(
      `SELECT w.*, m.user_id AS member_user_id, m.full_name_en AS member_name_en
       FROM welfare_applications w
       INNER JOIN members m ON m.id = w.member_id
       WHERE w.id = ?`
    )
    .get(numericId) as
    | {
        id: number;
        app_id: string;
        member_id: number;
        member_user_id: number | null;
        member_name_en: string;
        status: string;
        approved_amount: number;
        admin_response: string | null;
        internal_notes: string | null;
        subject: string;
      }
    | undefined;

  if (!app) {
    return NextResponse.json({ error: "Application not found" }, { status: 404 });
  }

  const body = await req.json();
  const nextStatus = body.status ?? app.status;
  const approvedAmount =
    body.approvedAmount !== undefined
      ? Math.max(0, Number(body.approvedAmount))
      : app.approved_amount;
  const adminResponse =
    body.adminResponse !== undefined ? String(body.adminResponse) : app.admin_response;
  const internalNotes =
    body.internalNotes !== undefined ? String(body.internalNotes) : app.internal_notes;

  db.prepare(
    `UPDATE welfare_applications
     SET status = ?, approved_amount = ?, admin_response = ?, internal_notes = ?,
         reviewed_by = ?, reviewed_at = datetime('now'), updated_at = datetime('now')
     WHERE id = ?`
  ).run(nextStatus, approvedAmount, adminResponse, internalNotes, auth.user.id, numericId);

  // If marked completed with disburseNow=true, auto-post balanced expense entry!
  let disbursedTx = null;
  if (body.disburseNow && approvedAmount > 0 && nextStatus === "completed") {
    const existingDisb = db
      .prepare(`SELECT id FROM welfare_disbursements WHERE application_id = ?`)
      .get(numericId);
    if (!existingDisb) {
      const expenseCat = db
        .prepare(`SELECT id FROM transaction_categories WHERE code = 'EXP-MED' OR tx_type = 'expense' LIMIT 1`)
        .get() as { id: number } | undefined;
      const bankAcc = db
        .prepare(`SELECT id FROM financial_accounts WHERE code = '1020' OR account_type = 'asset' LIMIT 1`)
        .get() as { id: number } | undefined;

      if (expenseCat && bankAcc) {
        const posted = postFinancialTransaction({
          txDate: new Date().toISOString().slice(0, 10),
          txType: "expense",
          categoryId: expenseCat.id,
          paymentAccountId: bankAcc.id,
          memberId: app.member_id,
          paymentMethod: body.paymentMethod || "bank",
          amount: approvedAmount,
          description: `Welfare disbursement (${app.app_id}) - ${app.subject}`,
          createdBy: auth.user.id,
        });
        db.prepare(
          `INSERT INTO welfare_disbursements (application_id, member_id, amount, disbursed_at, transaction_id, notes, created_by)
           VALUES (?, ?, ?, date('now'), ?, ?, ?)`
        ).run(numericId, app.member_id, approvedAmount, posted.id, adminResponse || null, auth.user.id);
        disbursedTx = posted;
      }
    }
  }

  if (app.member_user_id) {
    createNotification({
      type: "welfare",
      titleBn: `কল্যাণ আবেদনের আপডেট (${app.app_id})`,
      titleEn: `Welfare Request Updated (${app.app_id})`,
      messageBn: adminResponse || `আপনার আবেদনের বর্তমান অবস্থা: ${nextStatus}`,
      messageEn: adminResponse || `Your application status is now: ${nextStatus}`,
      linkUrl: "/member/welfare",
      recipientUserIds: [app.member_user_id],
      createdBy: auth.user.id,
    });
  }

  logAudit({
    actor: auth.user,
    action: "WELFARE_APP_UPDATED",
    entityType: "welfare_application",
    entityId: app.app_id,
    details: { status: nextStatus, approvedAmount, disbursed: Boolean(disbursedTx) },
  });

  return NextResponse.json({ ok: true, disbursedTx });
}

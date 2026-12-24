import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase";
import { createNotification, logAudit, requireApiRole } from "@/lib/auth";
import { postFinancialTransaction } from "@/lib/finance";

const patchSchema = z.object({
  status: z.enum(["paid", "pending", "waived"]),
  paymentMethod: z
    .enum(["cash", "bank", "bkash", "nagad", "rocket", "cheque", "other"])
    .optional(),
  notes: z.string().optional().nullable(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiRole(["super_admin", "admin", "accountant"]);
  if (auth.error) return auth.error;

  const id = Number((await context.params).id);
  const body = await req.json();
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid update payload." }, { status: 400 });
  }

  const sb = getSupabaseAdmin();
  const { data: contrib } = await sb
    .from("member_contributions")
    .select("*, members!member_contributions_member_id_fkey(id, user_id, membership_id, full_name_en, full_name_bn)")
    .eq("id", id)
    .maybeSingle();

  if (!contrib) {
    return NextResponse.json({ error: "Deposit record not found." }, { status: 404 });
  }

  const mem = Array.isArray(contrib.members) ? contrib.members[0] : contrib.members;
  const nextStatus = parsed.data.status;
  let transactionId: number | null = contrib.transaction_id ? Number(contrib.transaction_id) : null;
  const paidAt = nextStatus === "paid" ? new Date().toISOString().slice(0, 10) : null;

  // When marking paid for the first time, automatically record in Finance Ledger
  if (nextStatus === "paid" && contrib.status !== "paid" && !transactionId) {
    const [{ data: incCat }, { data: assetAcc }] = await Promise.all([
      sb
        .from("transaction_categories")
        .select("id")
        .eq("code", "INC-CONTRIB")
        .maybeSingle(),
      sb
        .from("financial_accounts")
        .select("id")
        .eq("account_type", "asset")
        .order("code", { ascending: true })
        .limit(1)
        .maybeSingle(),
    ]);

    if (incCat && assetAcc) {
      const posted = await postFinancialTransaction({
        txDate: paidAt!,
        txType: "income",
        categoryId: Number(incCat.id),
        paymentAccountId: Number(assetAcc.id),
        memberId: Number(contrib.member_id),
        paymentMethod: parsed.data.paymentMethod || contrib.payment_method || "cash",
        amount: Number(contrib.amount),
        description: `Monthly deposit (${contrib.period_month}) - ${mem?.full_name_en || ""} (${mem?.membership_id || ""})${contrib.paid_to_name ? ` | Paid to: ${contrib.paid_to_name}` : ""}${contrib.payment_ref ? ` | Ref: ${contrib.payment_ref}` : ""}`,
        createdBy: auth.user.id,
      });
      transactionId = posted.id;
    }
  }

  await sb
    .from("member_contributions")
    .update({
      status: nextStatus,
      paid_at: paidAt,
      transaction_id: transactionId,
      notes: parsed.data.notes !== undefined ? parsed.data.notes : contrib.notes,
    })
    .eq("id", id);

  if (nextStatus === "paid" && mem?.user_id) {
    await createNotification({
      type: "finance",
      titleBn: `চাঁদা পরিশোধ নিশ্চিত (${contrib.period_month})`,
      titleEn: `Deposit Received (${contrib.period_month})`,
      messageBn: `আপনার ${contrib.period_month} মাসের ৳${contrib.amount} চাঁদা পরিশোধিত হিসেবে লিপিবদ্ধ হয়েছে।`,
      messageEn: `Your deposit of BDT ${contrib.amount} for ${contrib.period_month} has been marked as paid.`,
      linkUrl: "/member/finance",
      recipientUserIds: [Number(mem.user_id)],
      createdBy: auth.user.id,
    });
  }

  await logAudit({
    actor: auth.user,
    action: "DEPOSIT_STATUS_UPDATED",
    entityType: "member_contributions",
    entityId: id,
    details: { status: nextStatus, periodMonth: contrib.period_month, memberId: contrib.member_id },
  });

  return NextResponse.json({ ok: true, status: nextStatus, transactionId });
}

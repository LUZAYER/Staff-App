import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { createNotification, logAudit, requireApiRole } from "@/lib/auth";
import { postFinancialTransaction } from "@/lib/finance";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiRole(["super_admin", "admin", "accountant"]);
  if (auth.error) return auth.error;

  const loanId = Number((await context.params).id);
  const body = await req.json();
  const installmentId = Number(body?.installmentId);
  if (!installmentId) {
    return NextResponse.json({ error: "installmentId is required." }, { status: 400 });
  }

  const sb = getSupabaseAdmin();
  const [{ data: loan }, { data: inst }] = await Promise.all([
    sb.from("loans").select("*, members(user_id, full_name_en, membership_id)").eq("id", loanId).maybeSingle(),
    sb.from("loan_installments").select("*").eq("id", installmentId).eq("loan_id", loanId).maybeSingle(),
  ]);

  if (!loan || !inst) {
    return NextResponse.json({ error: "Loan or installment not found." }, { status: 404 });
  }
  if (inst.status === "paid") {
    return NextResponse.json({ error: "Installment already paid." }, { status: 400 });
  }

  const mem = Array.isArray(loan.members) ? loan.members[0] : loan.members;
  const amount = Number(inst.amount);
  const today = new Date().toISOString().slice(0, 10);

  // Regular EMI goes back into collected money (INC-LOAN); 10% penalty/profit goes to Total Income (INC-LOAN-PROFIT)
  const catCode = inst.is_penalty ? "INC-LOAN-PROFIT" : "INC-LOAN";
  const [{ data: incCat }, { data: assetAcc }] = await Promise.all([
    sb.from("transaction_categories").select("id").eq("code", catCode).maybeSingle(),
    sb.from("financial_accounts").select("id").eq("account_type", "asset").order("code").limit(1).maybeSingle(),
  ]);

  let txId: number | null = null;
  if (incCat && assetAcc) {
    const posted = await postFinancialTransaction({
      txDate: today,
      txType: "income",
      categoryId: Number(incCat.id),
      paymentAccountId: Number(assetAcc.id),
      memberId: Number(loan.member_id),
      paymentMethod: "cash",
      amount,
      description: inst.is_penalty
        ? `Loan profit / 10% penalty (${loan.loan_code}) - ${mem?.full_name_en || ""}`
        : `Loan EMI #${inst.installment_no} (${loan.loan_code}) - ${mem?.full_name_en || ""}`,
      createdBy: auth.user.id,
    });
    txId = posted.id;
  }

  await sb
    .from("loan_installments")
    .update({ status: "paid", paid_at: today, transaction_id: txId })
    .eq("id", inst.id);

  const newTotalPaid = Math.round((Number(loan.total_paid || 0) + amount) * 100) / 100;
  const isCompleted = newTotalPaid + 0.01 >= Number(loan.total_payable);

  await sb
    .from("loans")
    .update({
      total_paid: newTotalPaid,
      status: isCompleted ? "completed" : loan.status,
      updated_at: new Date().toISOString(),
    })
    .eq("id", loan.id);

  if (mem?.user_id) {
    await createNotification({
      type: "finance",
      titleBn: inst.is_penalty
        ? `ঋণ জরিমানা পরিশোধিত (${loan.loan_code})`
        : `ঋণের কিস্তি পরিশোধিত (${loan.loan_code})`,
      titleEn: inst.is_penalty
        ? `Loan Penalty Paid (${loan.loan_code})`
        : `Loan EMI Paid (${loan.loan_code})`,
      messageBn: `৳${amount} পরিশোধ গৃহীত হয়েছে।${isCompleted ? " আপনার ঋণ সম্পূর্ণ পরিশোধ হয়েছে!" : ""}`,
      messageEn: `Payment of BDT ${amount} received.${isCompleted ? " Your loan is now fully repaid!" : ""}`,
      linkUrl: "/member/loans",
      recipientUserIds: [Number(mem.user_id)],
      createdBy: auth.user.id,
    });
  }

  await logAudit({
    actor: auth.user,
    action: inst.is_penalty ? "LOAN_PENALTY_PAID" : "LOAN_EMI_PAID",
    entityType: "loan",
    entityId: loan.loan_code,
    details: { installmentId: inst.id, amount, isCompleted },
  });

  return NextResponse.json({ ok: true, newTotalPaid, isCompleted });
}

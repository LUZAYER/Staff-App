import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { createNotification, logAudit, requireApiRole } from "@/lib/auth";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiRole(["super_admin", "admin", "accountant"]);
  if (auth.error) return auth.error;

  const loanId = Number((await context.params).id);
  const sb = getSupabaseAdmin();
  const { data: loan } = await sb
    .from("loans")
    .select("*, members(user_id, full_name_en)")
    .eq("id", loanId)
    .maybeSingle();

  if (!loan) return NextResponse.json({ error: "Loan not found." }, { status: 404 });
  if (loan.penalty_applied) {
    return NextResponse.json({ error: "10% penalty has already been applied to this loan." }, { status: 400 });
  }
  if (loan.status === "completed") {
    return NextResponse.json({ error: "Loan is already completed." }, { status: 400 });
  }

  const remaining = Math.max(0, Number(loan.total_payable) - Number(loan.total_paid || 0));
  const penaltyAmount = Math.round(remaining * 0.1 * 100) / 100;
  const newTotalPayable = Math.round((Number(loan.total_payable) + penaltyAmount) * 100) / 100;

  await sb
    .from("loans")
    .update({
      penalty_applied: true,
      penalty_amount: penaltyAmount,
      total_payable: newTotalPayable,
      status: "overdue",
      updated_at: new Date().toISOString(),
    })
    .eq("id", loanId);

  await sb.from("loan_installments").insert({
    loan_id: loanId,
    member_id: loan.member_id,
    installment_no: 99,
    due_month: new Date().toISOString().slice(0, 7),
    amount: penaltyAmount,
    is_penalty: true,
    status: "pending",
    notes: "10% overdue increase (not repaid within 12 months)",
  });

  const mem = Array.isArray(loan.members) ? loan.members[0] : loan.members;
  if (mem?.user_id) {
    await createNotification({
      type: "finance",
      titleBn: `ঋণ মেয়াদোত্তীর্ণ — ১০% বৃদ্ধি প্রযোজ্য (${loan.loan_code})`,
      titleEn: `Loan Overdue — 10% Increase Applied (${loan.loan_code})`,
      messageBn: `১২ মাসের মধ্যে ঋণ পরিশোধ না হওয়ায় অবশিষ্ট টাকার ওপর ১০% (৳${penaltyAmount}) যুক্ত করা হয়েছে।`,
      messageEn: `As the loan was not repaid within 12 months, a 10% charge (BDT ${penaltyAmount}) has been added.`,
      linkUrl: "/member/loans",
      recipientUserIds: [Number(mem.user_id)],
      createdBy: auth.user.id,
    });
  }

  await logAudit({
    actor: auth.user,
    action: "LOAN_10PCT_PENALTY_APPLIED",
    entityType: "loan",
    entityId: loan.loan_code,
    details: { remaining, penaltyAmount, newTotalPayable },
  });

  return NextResponse.json({ ok: true, penaltyAmount, newTotalPayable });
}

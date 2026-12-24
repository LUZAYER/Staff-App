import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase";
import { createNotification, logAudit, requireApiRole } from "@/lib/auth";
import { getFinancialSummary, postFinancialTransaction } from "@/lib/finance";

const decisionSchema = z.object({
  decision: z.enum(["approve", "reject"]),
  notes: z.string().optional().nullable(),
});

function addMonths(dateStr: string, months: number): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + months);
  return d.toISOString().slice(0, 10);
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiRole(["super_admin", "admin", "accountant"]);
  if (auth.error) return auth.error;

  const loanId = Number((await context.params).id);
  const body = await req.json();
  const parsed = decisionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid decision." }, { status: 400 });
  }

  const sb = getSupabaseAdmin();
  const { data: loan } = await sb
    .from("loans")
    .select("*, members(id, user_id, membership_id, full_name_en, full_name_bn)")
    .eq("id", loanId)
    .maybeSingle();

  if (!loan) return NextResponse.json({ error: "Loan request not found." }, { status: 404 });
  if (loan.status !== "requested") {
    return NextResponse.json({ error: "Loan request has already been processed." }, { status: 400 });
  }

  const mem = Array.isArray(loan.members) ? loan.members[0] : loan.members;

  if (parsed.data.decision === "reject") {
    await sb
      .from("loans")
      .update({
        status: "rejected",
        notes: parsed.data.notes?.trim() || loan.notes,
        updated_at: new Date().toISOString(),
      })
      .eq("id", loanId);

    if (mem?.user_id) {
      await createNotification({
        type: "finance",
        titleBn: `ঋণের আবেদন বাতিল হয়েছে (${loan.loan_code})`,
        titleEn: `Loan Request Rejected (${loan.loan_code})`,
        messageBn: parsed.data.notes?.trim() || "আপনার ঋণের আবেদন অনুমোদিত হয়নি।",
        messageEn: parsed.data.notes?.trim() || "Your loan request was not approved.",
        linkUrl: "/member/loans",
        recipientUserIds: [Number(mem.user_id)],
        createdBy: auth.user.id,
      });
    }

    await logAudit({ actor: auth.user, action: "LOAN_REQUEST_REJECTED", entityType: "loan", entityId: loan.loan_code });
    return NextResponse.json({ ok: true, status: "rejected" });
  }

  // APPROVE & ISSUE: check available savings balance first!
  const principal = Number(loan.principal_amount);
  const monthlyEmi = Number(loan.monthly_emi);
  const finance = await getFinancialSummary();

  if (finance.availableBalance < principal) {
    return NextResponse.json(
      {
        error: `সঞ্চয় তহবিলে পর্যাপ্ত টাকা নেই। প্রয়োজন: ৳${principal}, বর্তমান স্থিতি: ৳${finance.availableBalance}। / Not enough money in savings (Need ৳${principal}, Available ৳${finance.availableBalance}).`,
        insufficientFunds: true,
        availableBalance: finance.availableBalance,
      },
      { status: 400 }
    );
  }

  const issuedDate = new Date().toISOString().slice(0, 10);
  const dueDate12m = addMonths(issuedDate, 12);

  let disburseTxId: number | null = null;
  const [{ data: loanExpCat }, { data: assetAcc }] = await Promise.all([
    sb.from("transaction_categories").select("id").eq("code", "EXP-LOAN").maybeSingle(),
    sb.from("financial_accounts").select("id").eq("account_type", "asset").order("code").limit(1).maybeSingle(),
  ]);

  if (loanExpCat && assetAcc) {
    const posted = await postFinancialTransaction({
      txDate: issuedDate,
      txType: "expense",
      categoryId: Number(loanExpCat.id),
      paymentAccountId: Number(assetAcc.id),
      memberId: Number(loan.member_id),
      paymentMethod: "cash",
      amount: principal,
      description: `Loan approved & issued to ${mem?.full_name_en || ""} (${mem?.membership_id || ""}) - 10 months EMI`,
      createdBy: auth.user.id,
    });
    disburseTxId = posted.id;
  }

  await sb
    .from("loans")
    .update({
      status: "active",
      issued_date: issuedDate,
      due_date_12m: dueDate12m,
      disburse_tx_id: disburseTxId,
      notes: parsed.data.notes?.trim() || loan.notes,
      updated_at: new Date().toISOString(),
    })
    .eq("id", loanId);

  let runningTotal = 0;
  const installments = Array.from({ length: 10 }, (_, idx) => {
    const instNo = idx + 1;
    const dueMonth = addMonths(issuedDate, instNo).slice(0, 7);
    const amount = instNo === 10 ? Math.round((principal - runningTotal) * 100) / 100 : monthlyEmi;
    runningTotal += amount;
    return {
      loan_id: loanId,
      member_id: loan.member_id,
      installment_no: instNo,
      due_month: dueMonth,
      amount,
      is_penalty: false,
      status: "pending",
    };
  });
  await sb.from("loan_installments").insert(installments);

  if (mem?.user_id) {
    await createNotification({
      type: "finance",
      titleBn: `ঋণের আবেদন অনুমোদিত ও বিতরণ (${loan.loan_code})`,
      titleEn: `Loan Request Approved (${loan.loan_code})`,
      messageBn: `৳${principal} ঋণ অনুমোদিত হয়েছে। ১০ মাসের মাসিক কিস্তি: ৳${monthlyEmi}। ১২ মাসের মধ্যে পরিশোধ না করলে ১০% বৃদ্ধি প্রযোজ্য।`,
      messageEn: `Loan of BDT ${principal} approved. 10-month EMI: BDT ${monthlyEmi}/month. 10% applies if unpaid after 12 months.`,
      linkUrl: "/member/loans",
      recipientUserIds: [Number(mem.user_id)],
      createdBy: auth.user.id,
    });
  }

  await logAudit({
    actor: auth.user,
    action: "LOAN_REQUEST_APPROVED",
    entityType: "loan",
    entityId: loan.loan_code,
    details: { principal, monthlyEmi, dueDate12m },
  });

  return NextResponse.json({ ok: true, status: "active" });
}

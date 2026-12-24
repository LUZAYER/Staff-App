import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase";
import { createNotification, hasRole, logAudit, requireApiAuth, requireApiRole } from "@/lib/auth";
import { getFinancialSummary, postFinancialTransaction } from "@/lib/finance";
import { generateRefCode } from "@/lib/utils";

const createLoanSchema = z.object({
  memberId: z.coerce.number().int().positive(),
  principalAmount: z.coerce.number().positive("Loan amount must be greater than zero."),
  issuedDate: z.string().optional(),
  notes: z.string().optional().nullable(),
});

function addMonths(dateStr: string, months: number): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + months);
  return d.toISOString().slice(0, 10);
}

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;

  const sb = getSupabaseAdmin();
  const isStaff = hasRole(auth.user, ["super_admin", "admin", "accountant", "committee_member"]);

  // Everyone authenticated can view all Shomiti loans and EMI requests for transparency
  const { data } = await sb
    .from("loans")
    .select(
      "*, members(id, membership_id, full_name_bn, full_name_en, phone, photo_url), loan_installments(*)"
    )
    .order("created_at", { ascending: false });

  const today = new Date().toISOString().slice(0, 10);

  const items = (data || []).map((loan) => {
    const m = Array.isArray(loan.members) ? loan.members[0] : loan.members;
    const installments = ((loan.loan_installments || []) as Array<Record<string, unknown>>)
      .slice()
      .sort((a, b) => Number(a.installment_no) - Number(b.installment_no));

    const isPast12m =
      loan.status !== "completed" &&
      String(loan.due_date_12m) < today &&
      Number(loan.total_paid) < Number(loan.total_payable);

    return {
      ...loan,
      principal_amount: Number(loan.principal_amount),
      monthly_emi: Number(loan.monthly_emi),
      penalty_amount: Number(loan.penalty_amount || 0),
      total_payable: Number(loan.total_payable),
      total_paid: Number(loan.total_paid || 0),
      is_past_12m: isPast12m,
      is_mine: Boolean(auth.user.memberId && Number(loan.member_id) === Number(auth.user.memberId)),
      member_name_bn: m?.full_name_bn ?? "",
      member_name_en: m?.full_name_en ?? "",
      membership_id: m?.membership_id ?? "",
      member_phone: m?.phone ?? "",
      photo_url: m?.photo_url ?? null,
      installments,
    };
  });

  const fin = await getFinancialSummary();
  const availableBalance = fin.availableBalance;

  return NextResponse.json(
    { items, availableBalance, isStaff },
    {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
      },
    }
  );
}

export async function POST(req: NextRequest) {
  const auth = await requireApiRole(["super_admin", "admin", "accountant"]);
  if (auth.error) return auth.error;

  const body = await req.json();
  const parsed = createLoanSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid loan request." },
      { status: 400 }
    );
  }

  const sb = getSupabaseAdmin();
  const d = parsed.data;
  const principal = Math.round(d.principalAmount * 100) / 100;
  const monthlyEmi = Math.round((principal / 10) * 100) / 100;
  const issuedDate = d.issuedDate || new Date().toISOString().slice(0, 10);
  const dueDate12m = addMonths(issuedDate, 12);

  const { data: member } = await sb
    .from("members")
    .select("id, user_id, membership_id, full_name_bn, full_name_en")
    .eq("id", d.memberId)
    .is("deleted_at", null)
    .maybeSingle();

  if (!member) {
    return NextResponse.json({ error: "Member not found." }, { status: 404 });
  }

  // Enforce available savings check before issuing a loan
  const finCheck = await getFinancialSummary();
  if (finCheck.availableBalance < principal) {
    return NextResponse.json(
      {
        error: `সঞ্চয় তহবিলে পর্যাপ্ত টাকা নেই। প্রয়োজন: ৳${principal}, বর্তমান স্থিতি: ৳${finCheck.availableBalance}। / Not enough money in savings (Need ৳${principal}, Available ৳${finCheck.availableBalance}).`,
        insufficientFunds: true,
      },
      { status: 400 }
    );
  }

  // Record loan disbursement expense so collected balance decreases immediately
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
      memberId: Number(member.id),
      paymentMethod: "cash",
      amount: principal,
      description: `Loan issued to ${member.full_name_en} (${member.membership_id}) - 10 months EMI`,
      createdBy: auth.user.id,
    });
    disburseTxId = posted.id;
  }

  const loanCode = generateRefCode("LN");
  const { data: loan, error: loanErr } = await sb
    .from("loans")
    .insert({
      loan_code: loanCode,
      member_id: member.id,
      principal_amount: principal,
      monthly_emi: monthlyEmi,
      penalty_applied: false,
      penalty_amount: 0,
      total_payable: principal,
      total_paid: 0,
      issued_date: issuedDate,
      due_date_12m: dueDate12m,
      status: "active",
      notes: d.notes?.trim() || null,
      disburse_tx_id: disburseTxId,
      created_by: auth.user.id,
    })
    .select("id")
    .single();

  if (loanErr || !loan) {
    return NextResponse.json({ error: loanErr?.message || "Failed to create loan." }, { status: 400 });
  }

  // Create 10 monthly EMI installments (rounding remainder adjusted on last installment)
  let runningTotal = 0;
  const installments = Array.from({ length: 10 }, (_, idx) => {
    const instNo = idx + 1;
    const dueMonth = addMonths(issuedDate, instNo).slice(0, 7);
    const amount =
      instNo === 10
        ? Math.round((principal - runningTotal) * 100) / 100
        : monthlyEmi;
    runningTotal += amount;
    return {
      loan_id: loan.id,
      member_id: member.id,
      installment_no: instNo,
      due_month: dueMonth,
      amount,
      is_penalty: false,
      status: "pending",
    };
  });

  await sb.from("loan_installments").insert(installments);

  if (member.user_id) {
    await createNotification({
      type: "finance",
      titleBn: `ঋণ অনুমোদিত ও বিতরণ (${loanCode})`,
      titleEn: `Loan Issued (${loanCode})`,
      messageBn: `আপনার নামে ৳${principal} ঋণ অনুমোদিত হয়েছে। ১০ মাসের মাসিক কিস্তি: ৳${monthlyEmi}। ১২ মাসের মধ্যে পরিশোধ না করলে ১০% বৃদ্ধি প্রযোজ্য হবে।`,
      messageEn: `Loan of BDT ${principal} issued. 10-month EMI: BDT ${monthlyEmi}/month. A 10% increase applies if unpaid after 12 months.`,
      linkUrl: "/member/loans",
      recipientUserIds: [Number(member.user_id)],
      createdBy: auth.user.id,
    });
  }

  await logAudit({
    actor: auth.user,
    action: "LOAN_ISSUED",
    entityType: "loan",
    entityId: loanCode,
    details: { memberId: member.id, principal, monthlyEmi, dueDate12m },
  });

  return NextResponse.json({ ok: true, id: loan.id, loanCode, monthlyEmi }, { status: 201 });
}

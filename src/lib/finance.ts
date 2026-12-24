import { getSupabaseAdmin } from "./supabase";
import { generateRefCode } from "./utils";

export interface PostTransactionInput {
  txDate: string;
  txType: "income" | "expense";
  categoryId: number;
  paymentAccountId: number;
  memberId?: number | null;
  paymentMethod: "cash" | "bank" | "bkash" | "nagad" | "rocket" | "cheque" | "other";
  amount: number;
  description: string;
  createdBy: number;
}

export interface PostedTransactionResult {
  id: number;
  refId: string;
  receiptNo: string;
  journalEntryId: number;
  entryNo: string;
}

export async function postFinancialTransaction(
  input: PostTransactionInput
): Promise<PostedTransactionResult> {
  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    throw new Error("Transaction amount must be greater than zero.");
  }
  const roundedAmount = Math.round(input.amount * 100) / 100;
  const sb = getSupabaseAdmin();

  const { data: category } = await sb
    .from("transaction_categories")
    .select("id, tx_type, account_id")
    .eq("id", input.categoryId)
    .eq("is_active", true)
    .maybeSingle();

  if (!category) throw new Error("Invalid or inactive transaction category.");
  if (category.tx_type !== input.txType) {
    throw new Error("Transaction type does not match selected category.");
  }

  const { data: paymentAcc } = await sb
    .from("financial_accounts")
    .select("id, account_type")
    .eq("id", input.paymentAccountId)
    .eq("is_active", true)
    .maybeSingle();

  if (!paymentAcc || paymentAcc.account_type !== "asset") {
    throw new Error("Payment account must be an active asset (Cash/Bank) account.");
  }

  const entryNo = generateRefCode("JE");
  const refId = generateRefCode(input.txType === "income" ? "INC" : "EXP");
  const receiptNo = generateRefCode("RCP");

  const { data: je, error: jeErr } = await sb
    .from("journal_entries")
    .insert({
      entry_no: entryNo,
      entry_date: input.txDate,
      description: input.description,
      reference_type: "transaction",
      reference_id: refId,
      status: "posted",
      created_by: input.createdBy,
    })
    .select("id")
    .single();

  if (jeErr || !je) throw new Error(jeErr?.message || "Failed to create journal entry.");

  const debitAccountId = input.txType === "income" ? paymentAcc.id : category.account_id;
  const creditAccountId = input.txType === "income" ? category.account_id : paymentAcc.id;

  const { error: lineErr } = await sb.from("journal_entry_lines").insert([
    {
      journal_entry_id: je.id,
      account_id: debitAccountId,
      debit: roundedAmount,
      credit: 0,
      memo: input.description,
    },
    {
      journal_entry_id: je.id,
      account_id: creditAccountId,
      debit: 0,
      credit: roundedAmount,
      memo: input.description,
    },
  ]);

  if (lineErr) {
    await sb.from("journal_entries").delete().eq("id", je.id);
    throw new Error(lineErr.message);
  }

  const { data: tx, error: txErr } = await sb
    .from("transactions")
    .insert({
      ref_id: refId,
      tx_date: input.txDate,
      tx_type: input.txType,
      category_id: input.categoryId,
      payment_account_id: input.paymentAccountId,
      member_id: input.memberId ?? null,
      payment_method: input.paymentMethod,
      amount: roundedAmount,
      description: input.description,
      status: "posted",
      journal_entry_id: je.id,
      receipt_no: receiptNo,
      created_by: input.createdBy,
    })
    .select("id")
    .single();

  if (txErr || !tx) {
    await sb.from("journal_entries").delete().eq("id", je.id);
    throw new Error(txErr?.message || "Failed to post transaction.");
  }

  return {
    id: Number(tx.id),
    refId,
    receiptNo,
    journalEntryId: Number(je.id),
    entryNo,
  };
}

export async function reverseFinancialTransaction(
  transactionId: number,
  reason: string,
  userId: number
): Promise<{ reversalEntryNo: string }> {
  const sb = getSupabaseAdmin();
  const { data: tx } = await sb
    .from("transactions")
    .select("id, ref_id, status, journal_entry_id")
    .eq("id", transactionId)
    .maybeSingle();

  if (!tx) throw new Error("Transaction not found.");
  if (tx.status === "reversed") throw new Error("Transaction has already been reversed.");

  const { data: lines } = await sb
    .from("journal_entry_lines")
    .select("account_id, debit, credit")
    .eq("journal_entry_id", tx.journal_entry_id);

  const revEntryNo = generateRefCode("REV");
  const today = new Date().toISOString().slice(0, 10);
  const revDesc = `Reversal of ${tx.ref_id}: ${reason}`;

  const { data: revJe, error: revErr } = await sb
    .from("journal_entries")
    .insert({
      entry_no: revEntryNo,
      entry_date: today,
      description: revDesc,
      reference_type: "reversal",
      reference_id: tx.ref_id,
      status: "posted",
      created_by: userId,
    })
    .select("id")
    .single();

  if (revErr || !revJe) throw new Error(revErr?.message || "Failed to reverse journal entry.");

  await sb.from("journal_entry_lines").insert(
    (lines || []).map((l) => ({
      journal_entry_id: revJe.id,
      account_id: l.account_id,
      debit: l.credit,
      credit: l.debit,
      memo: revDesc,
    }))
  );

  await sb
    .from("journal_entries")
    .update({ status: "reversed", reversed_by_entry_id: revJe.id })
    .eq("id", tx.journal_entry_id);
  await sb.from("transactions").update({ status: "reversed" }).eq("id", transactionId);

  return { reversalEntryNo: revEntryNo };
}

export async function getFinancialSummary() {
  const sb = getSupabaseAdmin();
  const currentMonth = new Date().toISOString().slice(0, 7);

  const [{ data: txs }, { data: assetAccs }, { data: pendingContribs }] =
    await Promise.all([
      sb
        .from("transactions")
        .select("tx_type, amount, tx_date, status")
        .neq("status", "reversed"),
      sb
        .from("financial_accounts")
        .select("opening_balance")
        .eq("account_type", "asset"),
      sb
        .from("member_contributions")
        .select("amount")
        .in("status", ["pending", "submitted"]),
    ]);

  let totalIncome = 0;
  let totalExpense = 0;
  let monthIncome = 0;
  let monthExpense = 0;

  for (const t of txs || []) {
    const amt = Number(t.amount || 0);
    const isThisMonth = String(t.tx_date || "").startsWith(currentMonth);
    if (t.tx_type === "income") {
      totalIncome += amt;
      if (isThisMonth) monthIncome += amt;
    } else {
      totalExpense += amt;
      if (isThisMonth) monthExpense += amt;
    }
  }

  const openingBalance = (assetAccs || []).reduce(
    (s, a) => s + Number(a.opening_balance || 0),
    0
  );
  const outstandingDues = (pendingContribs || []).reduce(
    (s, c) => s + Number(c.amount || 0),
    0
  );

  return {
    totalIncome,
    totalExpense,
    openingBalance,
    availableBalance: openingBalance + totalIncome - totalExpense,
    monthIncome,
    monthExpense,
    outstandingDues,
    pendingDuesCount: (pendingContribs || []).length,
  };
}

export async function getMonthlyTrend(months = 6) {
  const sb = getSupabaseAdmin();
  const { data: txs } = await sb
    .from("transactions")
    .select("tx_date, tx_type, amount, status")
    .neq("status", "reversed");

  const map = new Map<string, { month: string; income: number; expense: number }>();
  for (const t of txs || []) {
    const month = String(t.tx_date || "").slice(0, 7);
    if (!month) continue;
    if (!map.has(month)) map.set(month, { month, income: 0, expense: 0 });
    const bucket = map.get(month)!;
    const amt = Number(t.amount || 0);
    if (t.tx_type === "income") bucket.income += amt;
    else bucket.expense += amt;
  }

  return Array.from(map.values())
    .sort((a, b) => a.month.localeCompare(b.month))
    .slice(-months);
}

export async function getMemberFinancialSummary(memberId: number) {
  const sb = getSupabaseAdmin();
  const [{ data: contribs }, { data: disbursements }] = await Promise.all([
    sb
      .from("member_contributions")
      .select("amount, status")
      .eq("member_id", memberId),
    sb
      .from("welfare_disbursements")
      .select("amount")
      .eq("member_id", memberId),
  ]);

  let paidContributions = 0;
  let pendingDues = 0;
  let pendingMonths = 0;
  for (const c of contribs || []) {
    const amt = Number(c.amount || 0);
    if (c.status === "paid") paidContributions += amt;
    else if (c.status === "pending" || c.status === "submitted") {
      pendingDues += amt;
      pendingMonths += 1;
    }
  }

  const welfareReceived = (disbursements || []).reduce(
    (s, d) => s + Number(d.amount || 0),
    0
  );

  return { paidContributions, pendingDues, pendingMonths, welfareReceived };
}

/**
 * Returns the current YYYY-MM string in Bangladesh timezone (Asia/Dhaka).
 */
export function getCurrentDhakaMonth(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === "year")?.value || String(new Date().getFullYear());
  const m = parts.find((p) => p.type === "month")?.value || String(new Date().getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

/**
 * Assigns a pending monthly deposit record for a newly added/approved active member
 * starting from their joining month (or the current month in Asia/Dhaka).
 * Reuses that month's deposit rate if already set, otherwise the latest month's rate,
 * otherwise defaults to 1000 BDT.
 */
export async function assignCurrentMonthDepositForMember(params: {
  memberId: number;
  periodMonth?: string | null;
}): Promise<{ periodMonth: string; amount: number } | null> {
  const sb = getSupabaseAdmin();
  const periodMonth =
    params.periodMonth && /^\d{4}-\d{2}$/.test(params.periodMonth)
      ? params.periodMonth
      : getCurrentDhakaMonth();

  // Check if that month already has a deposit rate set
  const { data: sameMonth } = await sb
    .from("member_contributions")
    .select("amount")
    .eq("period_month", periodMonth)
    .limit(1)
    .maybeSingle();

  let amount = sameMonth?.amount ? Number(sameMonth.amount) : 0;

  if (amount <= 0) {
    const { data: latest } = await sb
      .from("member_contributions")
      .select("amount, period_month")
      .order("period_month", { ascending: false })
      .limit(1)
      .maybeSingle();
    amount = latest?.amount ? Number(latest.amount) : 0;
  }

  if (amount <= 0) {
    amount = 1000;
  }

  const { error } = await sb
    .from("member_contributions")
    .upsert(
      {
        member_id: params.memberId,
        period_month: periodMonth,
        amount,
        status: "pending",
        notes: `Auto-assigned from joining month (${periodMonth})`,
      },
      { onConflict: "member_id,period_month", ignoreDuplicates: true }
    );

  if (error) {
    console.error("Failed to auto-assign monthly deposit for new member:", error);
    return null;
  }

  return { periodMonth, amount };
}

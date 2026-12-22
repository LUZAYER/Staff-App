import { getDb, withTransaction } from "./db";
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

/**
 * Posts a financial transaction using strict double-entry bookkeeping.
 * - Income: DR Asset (Cash/Bank), CR Income account
 * - Expense: DR Expense account, CR Asset (Cash/Bank)
 * Enforces SUM(debit) === SUM(credit) inside a single ACID transaction.
 */
export function postFinancialTransaction(
  input: PostTransactionInput
): PostedTransactionResult {
  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    throw new Error("Transaction amount must be greater than zero.");
  }

  const roundedAmount = Math.round(input.amount * 100) / 100;

  return withTransaction((db) => {
    const category = db
      .prepare(
        `SELECT id, code, name_en, tx_type, account_id
         FROM transaction_categories
         WHERE id = ? AND is_active = 1`
      )
      .get(input.categoryId) as
      | {
          id: number;
          code: string;
          name_en: string;
          tx_type: "income" | "expense";
          account_id: number;
        }
      | undefined;

    if (!category) throw new Error("Invalid or inactive transaction category.");
    if (category.tx_type !== input.txType) {
      throw new Error("Transaction type does not match selected category.");
    }

    const paymentAcc = db
      .prepare(
        `SELECT id, code, account_type
         FROM financial_accounts
         WHERE id = ? AND is_active = 1`
      )
      .get(input.paymentAccountId) as
      | { id: number; code: string; account_type: string }
      | undefined;

    if (!paymentAcc || paymentAcc.account_type !== "asset") {
      throw new Error("Payment account must be an active asset (Cash/Bank) account.");
    }

    const entryNo = generateRefCode("JE");
    const refId = generateRefCode(input.txType === "income" ? "INC" : "EXP");
    const receiptNo = generateRefCode("RCP");

    const jeRes = db
      .prepare(
        `INSERT INTO journal_entries (entry_no, entry_date, description, reference_type, reference_id, status, created_by)
         VALUES (?, ?, ?, 'transaction', ?, 'posted', ?)`
      )
      .run(entryNo, input.txDate, input.description, refId, input.createdBy);
    const journalEntryId = Number(jeRes.lastInsertRowid);

    const debitAccountId =
      input.txType === "income" ? paymentAcc.id : category.account_id;
    const creditAccountId =
      input.txType === "income" ? category.account_id : paymentAcc.id;

    const insertLine = db.prepare(
      `INSERT INTO journal_entry_lines (journal_entry_id, account_id, debit, credit, memo)
       VALUES (?, ?, ?, ?, ?)`
    );
    insertLine.run(journalEntryId, debitAccountId, roundedAmount, 0, input.description);
    insertLine.run(journalEntryId, creditAccountId, 0, roundedAmount, input.description);

    // Double-entry invariant check
    const balanceCheck = db
      .prepare(
        `SELECT ROUND(SUM(debit), 2) AS total_debit, ROUND(SUM(credit), 2) AS total_credit
         FROM journal_entry_lines WHERE journal_entry_id = ?`
      )
      .get(journalEntryId) as { total_debit: number; total_credit: number };

    if (balanceCheck.total_debit !== balanceCheck.total_credit) {
      throw new Error("Double-entry imbalance detected. Transaction aborted.");
    }

    const txRes = db
      .prepare(
        `INSERT INTO transactions
         (ref_id, tx_date, tx_type, category_id, payment_account_id, member_id,
          payment_method, amount, description, status, journal_entry_id, receipt_no, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'posted', ?, ?, ?)`
      )
      .run(
        refId,
        input.txDate,
        input.txType,
        input.categoryId,
        input.paymentAccountId,
        input.memberId ?? null,
        input.paymentMethod,
        roundedAmount,
        input.description,
        journalEntryId,
        receiptNo,
        input.createdBy
      );

    return {
      id: Number(txRes.lastInsertRowid),
      refId,
      receiptNo,
      journalEntryId,
      entryNo,
    };
  });
}

/**
 * Reverses a previously posted transaction by creating a mirror reversing journal entry.
 * Preserves full immutability & auditability.
 */
export function reverseFinancialTransaction(
  transactionId: number,
  reason: string,
  userId: number
): { reversalEntryNo: string } {
  return withTransaction((db) => {
    const tx = db
      .prepare(`SELECT * FROM transactions WHERE id = ?`)
      .get(transactionId) as
      | {
          id: number;
          ref_id: string;
          status: string;
          journal_entry_id: number;
          tx_date: string;
          description: string;
        }
      | undefined;

    if (!tx) throw new Error("Transaction not found.");
    if (tx.status === "reversed") {
      throw new Error("Transaction has already been reversed.");
    }

    const lines = db
      .prepare(
        `SELECT account_id, debit, credit, memo
         FROM journal_entry_lines WHERE journal_entry_id = ?`
      )
      .all(tx.journal_entry_id) as Array<{
      account_id: number;
      debit: number;
      credit: number;
      memo: string;
    }>;

    const revEntryNo = generateRefCode("REV");
    const today = new Date().toISOString().slice(0, 10);
    const revDesc = `Reversal of ${tx.ref_id}: ${reason}`;

    const revRes = db
      .prepare(
        `INSERT INTO journal_entries (entry_no, entry_date, description, reference_type, reference_id, status, created_by)
         VALUES (?, ?, ?, 'reversal', ?, 'posted', ?)`
      )
      .run(revEntryNo, today, revDesc, tx.ref_id, userId);
    const revJeId = Number(revRes.lastInsertRowid);

    const insertLine = db.prepare(
      `INSERT INTO journal_entry_lines (journal_entry_id, account_id, debit, credit, memo)
       VALUES (?, ?, ?, ?, ?)`
    );
    for (const line of lines) {
      // Swap debit & credit
      insertLine.run(revJeId, line.account_id, line.credit, line.debit, revDesc);
    }

    db.prepare(
      `UPDATE journal_entries SET status = 'reversed', reversed_by_entry_id = ? WHERE id = ?`
    ).run(revJeId, tx.journal_entry_id);

    db.prepare(`UPDATE transactions SET status = 'reversed' WHERE id = ?`).run(
      transactionId
    );

    return { reversalEntryNo: revEntryNo };
  });
}

export function getFinancialSummary() {
  const db = getDb();
  const currentMonth = new Date().toISOString().slice(0, 7);

  const totals = db
    .prepare(
      `SELECT
         COALESCE(SUM(CASE WHEN tx_type = 'income' AND status != 'reversed' THEN amount ELSE 0 END), 0) AS total_income,
         COALESCE(SUM(CASE WHEN tx_type = 'expense' AND status != 'reversed' THEN amount ELSE 0 END), 0) AS total_expense,
         COALESCE(SUM(CASE WHEN tx_type = 'income' AND status != 'reversed' AND strftime('%Y-%m', tx_date) = ? THEN amount ELSE 0 END), 0) AS month_income,
         COALESCE(SUM(CASE WHEN tx_type = 'expense' AND status != 'reversed' AND strftime('%Y-%m', tx_date) = ? THEN amount ELSE 0 END), 0) AS month_expense
       FROM transactions`
    )
    .get(currentMonth, currentMonth) as {
    total_income: number;
    total_expense: number;
    month_income: number;
    month_expense: number;
  };

  const openingRow = db
    .prepare(
      `SELECT COALESCE(SUM(opening_balance), 0) AS opening_cash
       FROM financial_accounts WHERE account_type = 'asset'`
    )
    .get() as { opening_cash: number };

  const outstandingRow = db
    .prepare(
      `SELECT COALESCE(SUM(amount), 0) AS outstanding_dues, COUNT(*) AS pending_count
       FROM member_contributions WHERE status = 'pending'`
    )
    .get() as { outstanding_dues: number; pending_count: number };

  const availableBalance =
    openingRow.opening_cash + totals.total_income - totals.total_expense;

  return {
    totalIncome: totals.total_income,
    totalExpense: totals.total_expense,
    openingBalance: openingRow.opening_cash,
    availableBalance,
    monthIncome: totals.month_income,
    monthExpense: totals.month_expense,
    outstandingDues: outstandingRow.outstanding_dues,
    pendingDuesCount: outstandingRow.pending_count,
  };
}

export function getMonthlyTrend(months = 6) {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT
         strftime('%Y-%m', tx_date) AS month,
         ROUND(SUM(CASE WHEN tx_type = 'income' AND status != 'reversed' THEN amount ELSE 0 END), 2) AS income,
         ROUND(SUM(CASE WHEN tx_type = 'expense' AND status != 'reversed' THEN amount ELSE 0 END), 2) AS expense
       FROM transactions
       WHERE status != 'reversed'
       GROUP BY strftime('%Y-%m', tx_date)
       ORDER BY month DESC
       LIMIT ?`
    )
    .all(months) as Array<{ month: string; income: number; expense: number }>;

  return rows.reverse().map((r) => ({
    month: String(r.month),
    income: Number(r.income),
    expense: Number(r.expense),
  }));
}

export function getMemberFinancialSummary(memberId: number) {
  const db = getDb();
  const contrib = db
    .prepare(
      `SELECT
         COALESCE(SUM(CASE WHEN status = 'paid' THEN amount ELSE 0 END), 0) AS paid_amount,
         COALESCE(SUM(CASE WHEN status = 'pending' THEN amount ELSE 0 END), 0) AS pending_amount,
         COUNT(CASE WHEN status = 'pending' THEN 1 END) AS pending_months
       FROM member_contributions
       WHERE member_id = ?`
    )
    .get(memberId) as {
    paid_amount: number;
    pending_amount: number;
    pending_months: number;
  };

  const welfare = db
    .prepare(
      `SELECT COALESCE(SUM(amount), 0) AS total_received
       FROM welfare_disbursements
       WHERE member_id = ?`
    )
    .get(memberId) as { total_received: number };

  return {
    paidContributions: contrib.paid_amount,
    pendingDues: contrib.pending_amount,
    pendingMonths: contrib.pending_months,
    welfareReceived: welfare.total_received,
  };
}

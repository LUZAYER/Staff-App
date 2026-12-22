import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireApiRole } from "@/lib/auth";
import { getFinancialSummary, getMonthlyTrend } from "@/lib/finance";

export async function GET() {
  const auth = await requireApiRole(["super_admin", "admin", "accountant", "committee_member"]);
  if (auth.error) return auth.error;

  const db = getDb();
  const summary = getFinancialSummary();
  const monthlyTrend = getMonthlyTrend(6);

  const accounts = db
    .prepare(
      `SELECT fa.*,
              COALESCE(SUM(jel.debit), 0) AS total_debit,
              COALESCE(SUM(jel.credit), 0) AS total_credit
       FROM financial_accounts fa
       LEFT JOIN journal_entry_lines jel ON jel.account_id = fa.id
       GROUP BY fa.id
       ORDER BY fa.code ASC`
    )
    .all();

  const categories = db
    .prepare(`SELECT * FROM transaction_categories WHERE is_active = 1 ORDER BY tx_type, code`)
    .all();

  const paymentAccounts = db
    .prepare(`SELECT id, code, name_bn, name_en FROM financial_accounts WHERE account_type = 'asset' AND is_active = 1 ORDER BY code`)
    .all();

  return NextResponse.json({
    summary,
    monthlyTrend,
    accounts,
    categories,
    paymentAccounts,
  });
}

import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { logAudit, requireApiRole } from "@/lib/auth";
import { csvEscape } from "@/lib/utils";

export async function GET() {
  const auth = await requireApiRole(["super_admin", "admin", "accountant"]);
  if (auth.error) return auth.error;

  const rows = getDb()
    .prepare(
      `SELECT t.ref_id, t.receipt_no, t.tx_date, t.tx_type, c.name_en AS category,
              fa.name_en AS account, t.payment_method, t.amount, t.status,
              m.membership_id, t.description, je.entry_no
       FROM transactions t
       INNER JOIN transaction_categories c ON c.id = t.category_id
       INNER JOIN financial_accounts fa ON fa.id = t.payment_account_id
       INNER JOIN journal_entries je ON je.id = t.journal_entry_id
       LEFT JOIN members m ON m.id = t.member_id
       ORDER BY t.tx_date DESC, t.id DESC`
    )
    .all() as Array<Record<string, unknown>>;

  const headers = [
    "Ref ID",
    "Receipt No",
    "Date",
    "Type",
    "Category",
    "Account",
    "Method",
    "Amount (BDT)",
    "Status",
    "Member ID",
    "Journal Entry",
    "Description",
  ];

  const lines = [
    headers.map(csvEscape).join(","),
    ...rows.map((r) =>
      [
        r.ref_id,
        r.receipt_no,
        r.tx_date,
        r.tx_type,
        r.category,
        r.account,
        r.payment_method,
        r.amount,
        r.status,
        r.membership_id,
        r.entry_no,
        r.description,
      ]
        .map(csvEscape)
        .join(",")
    ),
  ];

  logAudit({
    actor: auth.user,
    action: "FINANCE_EXPORTED_CSV",
    entityType: "transaction",
    details: { count: rows.length },
  });

  return new NextResponse("\uFEFF" + lines.join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="sks-transactions.csv"',
    },
  });
}

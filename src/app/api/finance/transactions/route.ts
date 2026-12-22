import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { logAudit, requireApiRole } from "@/lib/auth";
import { postFinancialTransaction } from "@/lib/finance";

const txSchema = z.object({
  txDate: z.string().min(8),
  txType: z.enum(["income", "expense"]),
  categoryId: z.coerce.number().int().positive(),
  paymentAccountId: z.coerce.number().int().positive(),
  memberId: z.coerce.number().int().positive().optional().nullable(),
  paymentMethod: z.enum(["cash", "bank", "bkash", "nagad", "rocket", "cheque", "other"]).default("cash"),
  amount: z.coerce.number().positive(),
  description: z.string().min(2),
});

export async function GET(req: NextRequest) {
  const auth = await requireApiRole(["super_admin", "admin", "accountant", "committee_member"]);
  if (auth.error) return auth.error;

  const { searchParams } = new URL(req.url);
  const type = searchParams.get("type") || "";
  const status = searchParams.get("status") || "";
  const from = searchParams.get("from") || "";
  const to = searchParams.get("to") || "";

  const where: string[] = [];
  const params: Array<string | number> = [];

  if (type && type !== "all") {
    where.push("t.tx_type = ?");
    params.push(type);
  }
  if (status && status !== "all") {
    where.push("t.status = ?");
    params.push(status);
  }
  if (from) {
    where.push("t.tx_date >= ?");
    params.push(from);
  }
  if (to) {
    where.push("t.tx_date <= ?");
    params.push(to);
  }

  const whereSql = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";

  const items = getDb()
    .prepare(
      `SELECT t.*, c.name_bn AS category_name_bn, c.name_en AS category_name_en,
              fa.name_bn AS account_name_bn, fa.name_en AS account_name_en,
              m.membership_id, m.full_name_bn AS member_name_bn, m.full_name_en AS member_name_en,
              je.entry_no
       FROM transactions t
       INNER JOIN transaction_categories c ON c.id = t.category_id
       INNER JOIN financial_accounts fa ON fa.id = t.payment_account_id
       INNER JOIN journal_entries je ON je.id = t.journal_entry_id
       LEFT JOIN members m ON m.id = t.member_id
       ${whereSql}
       ORDER BY t.tx_date DESC, t.id DESC
       LIMIT 200`
    )
    .all(...params);

  return NextResponse.json({ items });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiRole(["super_admin", "admin", "accountant"]);
  if (auth.error) return auth.error;

  const body = await req.json();
  const parsed = txSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid transaction fields" },
      { status: 400 }
    );
  }

  try {
    const result = postFinancialTransaction({
      ...parsed.data,
      memberId: parsed.data.memberId ?? null,
      createdBy: auth.user.id,
    });

    logAudit({
      actor: auth.user,
      action: "TRANSACTION_POSTED",
      entityType: "transaction",
      entityId: result.refId,
      details: {
        amount: parsed.data.amount,
        type: parsed.data.txType,
        journalEntry: result.entryNo,
      },
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to post transaction" },
      { status: 400 }
    );
  }
}

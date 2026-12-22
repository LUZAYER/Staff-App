import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase";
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
  const sb = getSupabaseAdmin();

  let query = sb
    .from("transactions")
    .select(
      "*, transaction_categories(name_bn, name_en), financial_accounts(name_bn, name_en), journal_entries(entry_no), members(membership_id, full_name_bn, full_name_en)"
    )
    .eq("organization_id", auth.user.organizationId)
    .order("tx_date", { ascending: false })
    .order("id", { ascending: false })
    .limit(200);

  if (type && type !== "all") query = query.eq("tx_type", type);

  const { data } = await query;
  const items = (data || []).map((t) => {
    const cat = Array.isArray(t.transaction_categories) ? t.transaction_categories[0] : t.transaction_categories;
    const acc = Array.isArray(t.financial_accounts) ? t.financial_accounts[0] : t.financial_accounts;
    const je = Array.isArray(t.journal_entries) ? t.journal_entries[0] : t.journal_entries;
    const mem = Array.isArray(t.members) ? t.members[0] : t.members;
    return {
      ...t,
      category_name_bn: cat?.name_bn ?? "",
      category_name_en: cat?.name_en ?? "",
      account_name_bn: acc?.name_bn ?? "",
      account_name_en: acc?.name_en ?? "",
      entry_no: je?.entry_no ?? "",
      membership_id: mem?.membership_id ?? null,
    };
  });

  return NextResponse.json({ items });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiRole(["super_admin", "admin", "accountant"]);
  if (auth.error) return auth.error;

  const body = await req.json();
  const parsed = txSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid transaction fields" }, { status: 400 });
  }

  try {
    const result = await postFinancialTransaction({
      ...parsed.data,
      memberId: parsed.data.memberId ?? null,
      createdBy: auth.user.id,
    });
    await logAudit({
      actor: auth.user,
      action: "TRANSACTION_POSTED",
      entityType: "transaction",
      entityId: result.refId,
      details: { amount: parsed.data.amount, type: parsed.data.txType, journalEntry: result.entryNo },
    });
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Failed to post transaction" }, { status: 400 });
  }
}

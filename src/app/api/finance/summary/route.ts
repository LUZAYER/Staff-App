import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { requireApiRole } from "@/lib/auth";
import { getFinancialSummary, getMonthlyTrend } from "@/lib/finance";

export async function GET() {
  const auth = await requireApiRole(["super_admin", "admin", "accountant", "committee_member"]);
  if (auth.error) return auth.error;

  const sb = getSupabaseAdmin();
  const [summary, monthlyTrend, catRes, accRes] = await Promise.all([
    getFinancialSummary(),
    getMonthlyTrend(6),
    sb.from("transaction_categories").select("*").eq("is_active", true).order("tx_type").order("code"),
    sb.from("financial_accounts").select("id, code, name_bn, name_en").eq("account_type", "asset").eq("is_active", true).order("code"),
  ]);

  return NextResponse.json({
    summary,
    monthlyTrend,
    categories: catRes.data || [],
    paymentAccounts: accRes.data || [],
  });
}

import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { logAudit, requireApiRole } from "@/lib/auth";
import { csvEscape } from "@/lib/utils";

export async function GET() {
  const auth = await requireApiRole(["super_admin", "admin", "accountant"]);
  if (auth.error) return auth.error;

  const { data } = await getSupabaseAdmin()
    .from("transactions")
    .select("ref_id, receipt_no, tx_date, tx_type, payment_method, amount, status, description, transaction_categories(name_en), financial_accounts(name_en), journal_entries(entry_no)")
    .order("tx_date", { ascending: false });

  const rows = data || [];
  const headers = ["Ref ID", "Receipt No", "Date", "Type", "Category", "Account", "Method", "Amount (BDT)", "Status", "Journal Entry", "Description"];
  const lines = [
    headers.map(csvEscape).join(","),
    ...rows.map((r) => {
      const cat = Array.isArray(r.transaction_categories) ? r.transaction_categories[0] : r.transaction_categories;
      const acc = Array.isArray(r.financial_accounts) ? r.financial_accounts[0] : r.financial_accounts;
      const je = Array.isArray(r.journal_entries) ? r.journal_entries[0] : r.journal_entries;
      return [r.ref_id, r.receipt_no, r.tx_date, r.tx_type, cat?.name_en ?? "", acc?.name_en ?? "", r.payment_method, r.amount, r.status, je?.entry_no ?? "", r.description]
        .map(csvEscape)
        .join(",");
    }),
  ];

  await logAudit({ actor: auth.user, action: "FINANCE_EXPORTED_CSV", entityType: "transaction", details: { count: rows.length } });
  return new NextResponse("\uFEFF" + lines.join("\n"), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="sks-transactions.csv"' },
  });
}

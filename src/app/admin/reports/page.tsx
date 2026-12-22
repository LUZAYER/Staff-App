import { getSupabaseAdmin } from "@/lib/supabase";
import { getLangFromCookie } from "@/lib/auth";
import { getDictionary } from "@/lib/i18n";
import { getFinancialSummary } from "@/lib/finance";
import { formatCurrency, pickText } from "@/lib/utils";
import { PrintButton } from "@/components/PrintButton";

export default async function AdminReportsPage() {
  const lang = await getLangFromCookie();
  const dict = getDictionary(lang);
  const sb = getSupabaseAdmin();
  const summary = await getFinancialSummary();

  const [{ data: rawAccounts }, { data: rawLines }] = await Promise.all([
    sb.from("financial_accounts").select("*").order("code", { ascending: true }),
    sb.from("journal_entry_lines").select("account_id, debit, credit"),
  ]);

  const totalsByAcc = new Map<number, { debit: number; credit: number }>();
  for (const l of rawLines || []) {
    const id = Number(l.account_id);
    if (!totalsByAcc.has(id)) totalsByAcc.set(id, { debit: 0, credit: 0 });
    const entry = totalsByAcc.get(id)!;
    entry.debit += Number(l.debit || 0);
    entry.credit += Number(l.credit || 0);
  }

  const accounts = (rawAccounts || []).map((a) => {
    const t = totalsByAcc.get(Number(a.id)) || { debit: 0, credit: 0 };
    return {
      code: a.code,
      name_bn: a.name_bn,
      name_en: a.name_en,
      account_type: a.account_type,
      total_debit: t.debit,
      total_credit: t.credit,
    };
  });

  const grandDebit = accounts.reduce((s, a) => s + a.total_debit, 0);
  const grandCredit = accounts.reduce((s, a) => s + a.total_credit, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div>
          <h2 className="text-xl font-bold text-[#14271e]">{dict.admin.reports}</h2>
          <p className="text-xs text-[#5b665f]">
            {lang === "bn"
              ? "আয়-ব্যয় বিবরণী ও ডাবল-এন্ট্রি ট্রায়াল ব্যালেন্স।"
              : "Live Income & Expenditure Statement and Double-Entry Trial Balance."}
          </p>
        </div>
        <PrintButton label={dict.common.print} />
      </div>

      <div className="card-surface p-6">
        <h3 className="text-base font-bold text-[#14271e] mb-4">
          {lang === "bn" ? "আয়-ব্যয় বিবরণী (সংক্ষিপ্ত)" : "Income & Expenditure Summary"}
        </h3>
        <div className="grid gap-4 sm:grid-cols-3 text-sm">
          <div className="rounded-md border border-[#dfe4de] bg-[#f7f8f6] p-4">
            <div className="text-xs text-[#5b665f]">{dict.admin.kpiTotalIncome}</div>
            <div className="mt-1 text-xl font-bold text-emerald-700">
              {formatCurrency(summary.totalIncome, lang)}
            </div>
          </div>
          <div className="rounded-md border border-[#dfe4de] bg-[#f7f8f6] p-4">
            <div className="text-xs text-[#5b665f]">{dict.admin.kpiTotalExpense}</div>
            <div className="mt-1 text-xl font-bold text-red-700">
              {formatCurrency(summary.totalExpense, lang)}
            </div>
          </div>
          <div className="rounded-md border border-[#cde0d4] bg-[#eaf2ed] p-4">
            <div className="text-xs text-[#2b4a3a]">{dict.admin.kpiAvailableBalance}</div>
            <div className="mt-1 text-xl font-bold text-[#14452f]">
              {formatCurrency(summary.availableBalance, lang)}
            </div>
          </div>
        </div>
      </div>

      <div className="card-surface overflow-hidden">
        <div className="border-b border-[#dfe4de] px-5 py-4 flex items-center justify-between">
          <h3 className="text-base font-bold text-[#14271e]">
            {lang === "bn" ? "ট্রায়াল ব্যালেন্স (জেনারেল লেজার)" : "Trial Balance (General Ledger)"}
          </h3>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
              Math.abs(grandDebit - grandCredit) < 0.01
                ? "bg-emerald-50 text-emerald-800"
                : "bg-red-50 text-red-800"
            }`}
          >
            {Math.abs(grandDebit - grandCredit) < 0.01 ? "BALANCED" : "IMBALANCED"}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#f7f8f6] text-xs font-semibold text-[#5b665f]">
              <tr>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">{lang === "bn" ? "হিসাবের নাম" : "Account Name"}</th>
                <th className="px-4 py-3">{lang === "bn" ? "ধরন" : "Type"}</th>
                <th className="px-4 py-3 text-right">{lang === "bn" ? "ডেবিট (৳)" : "Debit (৳)"}</th>
                <th className="px-4 py-3 text-right">{lang === "bn" ? "ক্রেডিট (৳)" : "Credit (৳)"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef1ed]">
              {accounts.map((a) => (
                <tr key={a.code}>
                  <td className="px-4 py-2.5 font-mono text-xs text-[#1b365d]">{a.code}</td>
                  <td className="px-4 py-2.5 font-medium">{pickText(lang, a.name_bn, a.name_en)}</td>
                  <td className="px-4 py-2.5 text-xs uppercase text-[#5b665f]">{a.account_type}</td>
                  <td className="px-4 py-2.5 text-right font-mono text-xs">{formatCurrency(a.total_debit, lang)}</td>
                  <td className="px-4 py-2.5 text-right font-mono text-xs">{formatCurrency(a.total_credit, lang)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-[#f7f8f6] font-bold text-sm border-t-2 border-[#dfe4de]">
              <tr>
                <td colSpan={3} className="px-4 py-3">{dict.common.total}</td>
                <td className="px-4 py-3 text-right font-mono text-[#14452f]">{formatCurrency(grandDebit, lang)}</td>
                <td className="px-4 py-3 text-right font-mono text-[#14452f]">{formatCurrency(grandCredit, lang)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
}

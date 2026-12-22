import { getSupabaseAdmin } from "@/lib/supabase";
import { getLangFromCookie, requirePageAuth } from "@/lib/auth";
import { getDictionary } from "@/lib/i18n";
import { formatCurrency, formatDate, pickText } from "@/lib/utils";
import { StatusBadge } from "@/components/StatusBadge";

export default async function MemberFinancePage() {
  const user = await requirePageAuth();
  const lang = await getLangFromCookie();
  const dict = getDictionary(lang);
  const sb = getSupabaseAdmin();

  const [contribRes, txRes] = user.memberId
    ? await Promise.all([
        sb
          .from("member_contributions")
          .select("*")
          .eq("member_id", user.memberId)
          .order("period_month", { ascending: false }),
        sb
          .from("transactions")
          .select("*, transaction_categories(name_bn, name_en)")
          .eq("member_id", user.memberId)
          .order("tx_date", { ascending: false }),
      ])
    : [{ data: [] }, { data: [] }];

  const contributions = contribRes.data || [];
  const transactions = (txRes.data || []) as Array<{
    id: number;
    ref_id: string;
    receipt_no: string;
    tx_date: string;
    amount: number;
    status: string;
    transaction_categories: { name_bn: string; name_en: string } | { name_bn: string; name_en: string }[] | null;
  }>;

  return (
    <div className="space-y-6">
      <div className="card-surface overflow-hidden">
        <div className="border-b border-[#dfe4de] px-5 py-4">
          <h2 className="text-base font-bold text-[#14271e]">{dict.member.myContributions}</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#f7f8f6] text-xs font-semibold text-[#5b665f]">
              <tr>
                <th className="px-5 py-3">{lang === "bn" ? "মাস" : "Month"}</th>
                <th className="px-5 py-3">{dict.common.amount}</th>
                <th className="px-5 py-3">{dict.common.status}</th>
                <th className="px-5 py-3">{lang === "bn" ? "পরিশোধের তারিখ" : "Paid Date"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef1ed]">
              {contributions.map((c) => (
                <tr key={c.id}>
                  <td className="px-5 py-3 font-medium">{c.period_month}</td>
                  <td className="px-5 py-3 font-semibold text-[#14271e]">
                    {formatCurrency(Number(c.amount), lang)}
                  </td>
                  <td className="px-5 py-3">
                    <StatusBadge status={c.status} />
                  </td>
                  <td className="px-5 py-3 text-xs text-[#5b665f]">
                    {c.paid_at ? formatDate(c.paid_at, lang) : "—"}
                  </td>
                </tr>
              ))}
              {contributions.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-5 py-8 text-center text-xs text-[#5b665f]">
                    {dict.common.noData}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card-surface overflow-hidden">
        <div className="border-b border-[#dfe4de] px-5 py-4">
          <h2 className="text-base font-bold text-[#14271e]">{dict.member.myTransactions}</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#f7f8f6] text-xs font-semibold text-[#5b665f]">
              <tr>
                <th className="px-5 py-3">{dict.member.receipt}</th>
                <th className="px-5 py-3">{dict.common.date}</th>
                <th className="px-5 py-3">{dict.common.category}</th>
                <th className="px-5 py-3">{dict.common.amount}</th>
                <th className="px-5 py-3">{dict.common.status}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef1ed]">
              {transactions.map((t) => {
                const cat = Array.isArray(t.transaction_categories)
                  ? t.transaction_categories[0]
                  : t.transaction_categories;
                return (
                  <tr key={t.id}>
                    <td className="px-5 py-3 font-mono text-xs text-[#1b365d]">
                      {t.receipt_no || t.ref_id}
                    </td>
                    <td className="px-5 py-3 text-xs text-[#5b665f]">
                      {formatDate(t.tx_date, lang)}
                    </td>
                    <td className="px-5 py-3">
                      {cat ? pickText(lang, cat.name_bn, cat.name_en) : "—"}
                    </td>
                    <td className="px-5 py-3 font-semibold">
                      {formatCurrency(Number(t.amount), lang)}
                    </td>
                    <td className="px-5 py-3">
                      <StatusBadge status={t.status} />
                    </td>
                  </tr>
                );
              })}
              {transactions.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-xs text-[#5b665f]">
                    {dict.common.noData}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

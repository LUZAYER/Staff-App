import { getDb } from "@/lib/db";
import { getLangFromCookie, requirePageAuth } from "@/lib/auth";
import { getDictionary } from "@/lib/i18n";
import { formatCurrency, formatDate, pickText } from "@/lib/utils";
import { StatusBadge } from "@/components/StatusBadge";

export default async function MemberFinancePage() {
  const user = await requirePageAuth();
  const lang = await getLangFromCookie();
  const dict = getDictionary(lang);
  const db = getDb();

  const contributions = user.memberId
    ? (db
        .prepare(
          `SELECT * FROM member_contributions WHERE member_id = ? ORDER BY period_month DESC`
        )
        .all(user.memberId) as Array<{
        id: number;
        period_month: string;
        amount: number;
        status: string;
        paid_at: string | null;
      }>)
    : [];

  const transactions = user.memberId
    ? (db
        .prepare(
          `SELECT t.*, c.name_bn AS cat_bn, c.name_en AS cat_en
           FROM transactions t
           INNER JOIN transaction_categories c ON c.id = t.category_id
           WHERE t.member_id = ?
           ORDER BY t.tx_date DESC, t.id DESC`
        )
        .all(user.memberId) as Array<{
        id: number;
        ref_id: string;
        receipt_no: string;
        tx_date: string;
        tx_type: string;
        amount: number;
        payment_method: string;
        status: string;
        description: string;
        cat_bn: string;
        cat_en: string;
      }>)
    : [];

  return (
    <div className="space-y-6">
      <div className="card-surface overflow-hidden">
        <div className="border-b border-[#dfe4de] px-5 py-4">
          <h2 className="text-base font-bold text-[#14271e]">
            {dict.member.myContributions}
          </h2>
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
                    {formatCurrency(c.amount, lang)}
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
          <h2 className="text-base font-bold text-[#14271e]">
            {dict.member.myTransactions}
          </h2>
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
              {transactions.map((t) => (
                <tr key={t.id}>
                  <td className="px-5 py-3 font-mono text-xs text-[#1b365d]">
                    {t.receipt_no || t.ref_id}
                  </td>
                  <td className="px-5 py-3 text-xs text-[#5b665f]">
                    {formatDate(t.tx_date, lang)}
                  </td>
                  <td className="px-5 py-3">
                    {pickText(lang, t.cat_bn, t.cat_en)}
                  </td>
                  <td className="px-5 py-3 font-semibold">
                    {formatCurrency(t.amount, lang)}
                  </td>
                  <td className="px-5 py-3">
                    <StatusBadge status={t.status} />
                  </td>
                </tr>
              ))}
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

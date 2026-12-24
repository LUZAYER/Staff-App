import { getSupabaseAdmin } from "@/lib/supabase";
import { getLangFromCookie, requirePageAuth } from "@/lib/auth";
import { getDictionary } from "@/lib/i18n";
import { formatCurrency, formatDate, pickText } from "@/lib/utils";
import { StatusBadge } from "@/components/StatusBadge";
import {
  MemberDepositSubmitSection,
  type MemberContributionRow,
} from "@/components/MemberDepositSubmitSection";

export default async function MemberFinancePage() {
  const user = await requirePageAuth();
  const lang = await getLangFromCookie();
  const dict = getDictionary(lang);
  const sb = getSupabaseAdmin();

  const [contribRes, txRes] = user.memberId
    ? await Promise.all([
        sb
          .from("member_contributions")
          .select("id, period_month, amount, status, paid_at, submitted_at, payment_method, paid_to_member_id, paid_to_name, payment_ref, attachment_url, attachment_name, notes")
          .eq("member_id", user.memberId)
          .order("period_month", { ascending: false }),
        sb
          .from("transactions")
          .select("*, transaction_categories(code, name_bn, name_en)")
          .eq("member_id", user.memberId)
          .order("tx_date", { ascending: false }),
      ])
    : [{ data: [] }, { data: [] }];

  const contributions: MemberContributionRow[] = (contribRes.data || []).map((c) => ({
    id: Number(c.id),
    period_month: String(c.period_month),
    amount: Number(c.amount),
    status: String(c.status),
    paid_at: c.paid_at ?? null,
    submitted_at: c.submitted_at ?? null,
    payment_method: c.payment_method ?? null,
    paid_to_member_id: c.paid_to_member_id ? Number(c.paid_to_member_id) : null,
    paid_to_name: c.paid_to_name ?? null,
    payment_ref: c.payment_ref ?? null,
    attachment_url: c.attachment_url ?? null,
    attachment_name: c.attachment_name ?? null,
    notes: c.notes ?? null,
  }));
  const transactions = (txRes.data || []) as Array<{
    id: number;
    ref_id: string;
    receipt_no: string;
    tx_date: string;
    tx_type: string;
    amount: number;
    status: string;
    transaction_categories:
      | { code?: string; name_bn: string; name_en: string }
      | { code?: string; name_bn: string; name_en: string }[]
      | null;
  }>;

  return (
    <div className="space-y-6">
      <MemberDepositSubmitSection initialContributions={contributions} />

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
                // From member's perspective:
                // - Shomiti 'expense' (loan disbursement / welfare payout) = member RECEIVED money -> GREEN (+)
                // - Shomiti 'income' (deposit / EMI repayment / profit) = member PAID money -> RED (-)
                const isReceived = t.tx_type === "expense";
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
                    <td
                      className={`px-5 py-3 font-bold ${
                        isReceived ? "text-emerald-600" : "text-red-600"
                      }`}
                    >
                      {isReceived ? "+" : "-"}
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

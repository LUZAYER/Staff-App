import Link from "next/link";
import { getDb } from "@/lib/db";
import { getLangFromCookie } from "@/lib/auth";
import { getDictionary } from "@/lib/i18n";
import { getFinancialSummary, getMonthlyTrend } from "@/lib/finance";
import { formatCurrency, formatDate, formatNumber, pickText } from "@/lib/utils";
import { AdminCharts } from "@/components/AdminCharts";
import { StatusBadge } from "@/components/StatusBadge";

export default async function AdminOverviewPage() {
  const lang = await getLangFromCookie();
  const dict = getDictionary(lang);
  const db = getDb();

  const totalMembers = (
    db
      .prepare(`SELECT COUNT(*) AS cnt FROM members WHERE deleted_at IS NULL`)
      .get() as { cnt: number }
  ).cnt;
  const activeMembers = (
    db
      .prepare(
        `SELECT COUNT(*) AS cnt FROM members WHERE deleted_at IS NULL AND status = 'active'`
      )
      .get() as { cnt: number }
  ).cnt;
  const pendingJoinApps = (
    db
      .prepare(
        `SELECT COUNT(*) AS cnt FROM membership_applications WHERE status IN ('submitted', 'under_review')`
      )
      .get() as { cnt: number }
  ).cnt;
  const pendingWelfare = (
    db
      .prepare(
        `SELECT COUNT(*) AS cnt FROM welfare_applications WHERE status IN ('submitted', 'under_review', 'info_required')`
      )
      .get() as { cnt: number }
  ).cnt;
  const upcomingEvents = (
    db
      .prepare(`SELECT COUNT(*) AS cnt FROM events WHERE status = 'upcoming'`)
      .get() as { cnt: number }
  ).cnt;

  const finance = getFinancialSummary();
  const monthlyTrend = getMonthlyTrend(6);

  const welfareBreakdown = (
    db
      .prepare(
        `SELECT status, COUNT(*) AS count FROM welfare_applications GROUP BY status`
      )
      .all() as Array<{ status: string; count: number }>
  ).map((r) => ({ status: String(r.status), count: Number(r.count) }));

  const recentTransactions = db
    .prepare(
      `SELECT t.id, t.ref_id, t.tx_date, t.tx_type, t.amount, t.status,
              c.name_bn AS cat_bn, c.name_en AS cat_en
       FROM transactions t
       INNER JOIN transaction_categories c ON c.id = t.category_id
       ORDER BY t.tx_date DESC, t.id DESC
       LIMIT 6`
    )
    .all() as Array<{
    id: number;
    ref_id: string;
    tx_date: string;
    tx_type: string;
    amount: number;
    status: string;
    cat_bn: string;
    cat_en: string;
  }>;

  const latestPosts = db
    .prepare(
      `SELECT id, slug, title_bn, title_en, status, published_at, created_at
       FROM news_posts ORDER BY created_at DESC LIMIT 5`
    )
    .all() as Array<{
    id: number;
    slug: string;
    title_bn: string;
    title_en: string;
    status: string;
    published_at: string | null;
    created_at: string;
  }>;

  const kpis = [
    { label: dict.admin.kpiTotalMembers, value: formatNumber(totalMembers, lang), tone: "text-[#14271e]" },
    { label: dict.admin.kpiActiveMembers, value: formatNumber(activeMembers, lang), tone: "text-[#14452f]" },
    { label: dict.admin.kpiPendingApps, value: formatNumber(pendingJoinApps, lang), tone: "text-amber-700" },
    { label: dict.admin.kpiPendingWelfare, value: formatNumber(pendingWelfare, lang), tone: "text-[#1b365d]" },
    { label: dict.admin.kpiAvailableBalance, value: formatCurrency(finance.availableBalance, lang), tone: "text-[#14452f]" },
    { label: dict.admin.kpiTotalIncome, value: formatCurrency(finance.totalIncome, lang), tone: "text-emerald-700" },
    { label: dict.admin.kpiTotalExpense, value: formatCurrency(finance.totalExpense, lang), tone: "text-red-700" },
    { label: dict.admin.kpiUpcomingEvents, value: formatNumber(upcomingEvents, lang), tone: "text-[#1b365d]" },
  ];

  return (
    <div className="space-y-6">
      {/* Live KPI Grid */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="card-surface p-4 sm:p-5">
            <div className="text-xs font-medium text-[#5b665f]">{kpi.label}</div>
            <div className={`mt-2 text-xl sm:text-2xl font-bold ${kpi.tone}`}>
              {kpi.value}
            </div>
          </div>
        ))}
      </div>

      {/* Live Recharts Visualizations */}
      <AdminCharts
        monthlyTrend={monthlyTrend}
        welfareBreakdown={welfareBreakdown}
      />

      {/* Recent Activity */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card-surface overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#dfe4de] px-5 py-3.5">
            <h3 className="text-sm font-bold text-[#14271e]">
              {dict.admin.recentTransactions}
            </h3>
            <Link
              href="/admin/finance"
              className="text-xs font-semibold text-[#14452f] hover:underline"
            >
              {dict.common.viewAll}
            </Link>
          </div>
          <div className="divide-y divide-[#eef1ed]">
            {recentTransactions.map((tx) => (
              <div
                key={tx.id}
                className="flex items-center justify-between px-5 py-3 text-sm"
              >
                <div className="min-w-0">
                  <div className="font-medium text-[#1b241f] truncate">
                    {pickText(lang, tx.cat_bn, tx.cat_en)}
                  </div>
                  <div className="text-[11px] text-[#5b665f]">
                    {tx.ref_id} • {formatDate(tx.tx_date, lang)}
                  </div>
                </div>
                <div className="text-right shrink-0 ml-3">
                  <div
                    className={`font-bold text-sm ${
                      tx.tx_type === "income" ? "text-emerald-700" : "text-red-700"
                    }`}
                  >
                    {tx.tx_type === "income" ? "+" : "-"}
                    {formatCurrency(tx.amount, lang)}
                  </div>
                  <StatusBadge status={tx.status} className="text-[10px]" />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="card-surface overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#dfe4de] px-5 py-3.5">
            <h3 className="text-sm font-bold text-[#14271e]">
              {dict.admin.latestPosts}
            </h3>
            <Link
              href="/admin/news"
              className="text-xs font-semibold text-[#14452f] hover:underline"
            >
              {dict.common.viewAll}
            </Link>
          </div>
          <div className="divide-y divide-[#eef1ed]">
            {latestPosts.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between gap-3 px-5 py-3 text-sm"
              >
                <div className="min-w-0">
                  <div className="font-medium text-[#1b241f] truncate">
                    {pickText(lang, p.title_bn, p.title_en)}
                  </div>
                  <div className="text-[11px] text-[#5b665f]">
                    {formatDate(p.published_at || p.created_at, lang)}
                  </div>
                </div>
                <StatusBadge status={p.status} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

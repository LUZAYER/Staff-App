import Link from "next/link";
import { getSupabaseAdmin } from "@/lib/supabase";
import { getLangFromCookie, requirePageRole, ADMIN_ROLES } from "@/lib/auth";
import { getDictionary } from "@/lib/i18n";
import { getFinancialSummary, getMonthlyTrend } from "@/lib/finance";
import { formatCurrency, formatDate, formatNumber, pickText } from "@/lib/utils";
import { AdminCharts } from "@/components/AdminCharts";
import { StatusBadge } from "@/components/StatusBadge";

export default async function AdminOverviewPage() {
  const user = await requirePageRole(ADMIN_ROLES);
  const lang = await getLangFromCookie();
  const dict = getDictionary(lang);
  const sb = getSupabaseAdmin();

  const [
    totalMembersRes,
    activeMembersRes,
    pendingJoinRes,
    pendingWelfareRes,
    upcomingEventsRes,
    welfareAllRes,
    recentTxRes,
    latestPostsRes,
    finance,
    monthlyTrend,
  ] = await Promise.all([
    sb.from("members").select("*", { count: "exact", head: true }).is("deleted_at", null),
    sb.from("members").select("*", { count: "exact", head: true }).is("deleted_at", null).eq("status", "active"),
    sb.from("membership_applications").select("*", { count: "exact", head: true }).in("status", ["submitted", "under_review"]),
    sb.from("welfare_applications").select("*", { count: "exact", head: true }).in("status", ["submitted", "under_review", "info_required"]),
    sb.from("events").select("*", { count: "exact", head: true }).eq("status", "upcoming"),
    sb.from("welfare_applications").select("status"),
    sb
      .from("transactions")
      .select("id, ref_id, tx_date, tx_type, amount, status, transaction_categories(name_bn, name_en)")
      .order("tx_date", { ascending: false })
      .order("id", { ascending: false })
      .limit(6),
    sb
      .from("news_posts")
      .select("id, slug, title_bn, title_en, status, published_at, created_at")
      .order("created_at", { ascending: false })
      .limit(5),
    getFinancialSummary(),
    getMonthlyTrend(6),
  ]);

  const statusCounts = new Map<string, number>();
  for (const w of welfareAllRes.data || []) {
    const s = String(w.status);
    statusCounts.set(s, (statusCounts.get(s) || 0) + 1);
  }
  const welfareBreakdown = Array.from(statusCounts.entries()).map(([status, count]) => ({
    status,
    count,
  }));

  const recentTransactions = (recentTxRes.data || []) as Array<{
    id: number;
    ref_id: string;
    tx_date: string;
    tx_type: string;
    amount: number;
    status: string;
    transaction_categories: { name_bn: string; name_en: string } | { name_bn: string; name_en: string }[] | null;
  }>;
  const latestPosts = latestPostsRes.data || [];

  const kpis = [
    { label: dict.admin.kpiTotalMembers, value: formatNumber(totalMembersRes.count ?? 0, lang), tone: "text-[#14271e]" },
    { label: dict.admin.kpiActiveMembers, value: formatNumber(activeMembersRes.count ?? 0, lang), tone: "text-[#14452f]" },
    { label: dict.admin.kpiPendingApps, value: formatNumber(pendingJoinRes.count ?? 0, lang), tone: "text-amber-700" },
    { label: dict.admin.kpiPendingWelfare, value: formatNumber(pendingWelfareRes.count ?? 0, lang), tone: "text-[#1b365d]" },
    { label: dict.admin.kpiAvailableBalance, value: formatCurrency(finance.availableBalance, lang), tone: "text-[#14452f]" },
    { label: dict.admin.kpiTotalIncome, value: formatCurrency(finance.totalIncome, lang), tone: "text-emerald-700" },
    { label: dict.admin.kpiTotalExpense, value: formatCurrency(finance.totalExpense, lang), tone: "text-red-700" },
    { label: dict.admin.kpiUpcomingEvents, value: formatNumber(upcomingEventsRes.count ?? 0, lang), tone: "text-[#1b365d]" },
  ];

  return (
    <div className="space-y-6">
      {/* SaaS Organization Workspace & Invite Code Banner */}
      <div className="card-surface p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 border-l-4 border-l-[#14452f]">
        <div>
          <div className="text-xs font-medium text-[#5b665f]">
            {lang === "bn" ? "আপনার সংগঠন" : "Active Organization"}
          </div>
          <div className="text-base font-bold text-[#14271e]">
            {pickText(lang, user.organizationNameBn, user.organizationNameEn)}
          </div>
        </div>
        <div className="flex items-center gap-2 rounded-lg border border-[#cde0d4] bg-[#eaf2ed] px-3.5 py-2">
          <span className="text-xs text-[#2b4a3a]">
            {lang === "bn" ? "সদস্য জয়েন কোড:" : "Join Code:"}
          </span>
          <span className="font-mono text-sm font-bold tracking-wider text-[#14452f]">
            {user.organizationJoinCode}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="card-surface p-4 sm:p-5">
            <div className="text-xs font-medium text-[#5b665f]">{kpi.label}</div>
            <div className={`mt-2 text-xl sm:text-2xl font-bold ${kpi.tone}`}>{kpi.value}</div>
          </div>
        ))}
      </div>

      <AdminCharts monthlyTrend={monthlyTrend} welfareBreakdown={welfareBreakdown} />

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card-surface overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#dfe4de] px-5 py-3.5">
            <h3 className="text-sm font-bold text-[#14271e]">{dict.admin.recentTransactions}</h3>
            <Link href="/admin/finance" className="text-xs font-semibold text-[#14452f] hover:underline">
              {dict.common.viewAll}
            </Link>
          </div>
          <div className="divide-y divide-[#eef1ed]">
            {recentTransactions.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#5b665f]">{dict.common.noData}</div>
            ) : (
              recentTransactions.map((tx) => {
                const cat = Array.isArray(tx.transaction_categories)
                  ? tx.transaction_categories[0]
                  : tx.transaction_categories;
                return (
                  <div key={tx.id} className="flex items-center justify-between px-5 py-3 text-sm">
                    <div className="min-w-0">
                      <div className="font-medium text-[#1b241f] truncate">
                        {cat ? pickText(lang, cat.name_bn, cat.name_en) : "—"}
                      </div>
                      <div className="text-[11px] text-[#5b665f]">
                        {tx.ref_id} • {formatDate(tx.tx_date, lang)}
                      </div>
                    </div>
                    <div className="text-right shrink-0 ml-3">
                      <div className={`font-bold text-sm ${tx.tx_type === "income" ? "text-emerald-700" : "text-red-700"}`}>
                        {tx.tx_type === "income" ? "+" : "-"}
                        {formatCurrency(Number(tx.amount), lang)}
                      </div>
                      <StatusBadge status={tx.status} className="text-[10px]" />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="card-surface overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#dfe4de] px-5 py-3.5">
            <h3 className="text-sm font-bold text-[#14271e]">{dict.admin.latestPosts}</h3>
            <Link href="/admin/news" className="text-xs font-semibold text-[#14452f] hover:underline">
              {dict.common.viewAll}
            </Link>
          </div>
          <div className="divide-y divide-[#eef1ed]">
            {latestPosts.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#5b665f]">{dict.common.noData}</div>
            ) : (
              latestPosts.map((p) => (
                <div key={p.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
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
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

import Link from "next/link";
import {
  ArrowRight,
  CreditCard,
  FileText,
  Handshake,
  Wallet,
} from "lucide-react";
import { getDb } from "@/lib/db";
import { getLangFromCookie, requirePageAuth } from "@/lib/auth";
import { getDictionary } from "@/lib/i18n";
import { getMemberFinancialSummary } from "@/lib/finance";
import { formatCurrency, formatDate, formatNumber, pickText } from "@/lib/utils";
import { StatusBadge } from "@/components/StatusBadge";

export default async function MemberOverviewPage() {
  const user = await requirePageAuth();
  const lang = await getLangFromCookie();
  const dict = getDictionary(lang);
  const db = getDb();

  const finance = user.memberId
    ? getMemberFinancialSummary(user.memberId)
    : { paidContributions: 0, pendingDues: 0, pendingMonths: 0, welfareReceived: 0 };

  const openAppsCount = user.memberId
    ? (
        db
          .prepare(
            `SELECT COUNT(*) AS cnt FROM welfare_applications
             WHERE member_id = ? AND status IN ('submitted', 'under_review', 'info_required')`
          )
          .get(user.memberId) as { cnt: number }
      ).cnt
    : 0;

  const recentNotices = db
    .prepare(
      `SELECT slug, title_bn, title_en, published_at, created_at, is_urgent
       FROM news_posts
       WHERE status = 'published'
       ORDER BY is_pinned DESC, is_urgent DESC, COALESCE(published_at, created_at) DESC
       LIMIT 4`
    )
    .all() as Array<{
    slug: string;
    title_bn: string;
    title_en: string;
    published_at: string | null;
    created_at: string;
    is_urgent: number;
  }>;

  const memberRow = user.memberId
    ? (db
        .prepare(
          `SELECT m.*, d.name_bn AS dept_bn, d.name_en AS dept_en
           FROM members m
           LEFT JOIN departments d ON d.id = m.department_id
           WHERE m.id = ?`
        )
        .get(user.memberId) as
        | {
            membership_id: string;
            joining_date: string;
            status: string;
            membership_category: string;
            designation_bn: string | null;
            designation_en: string | null;
            dept_bn: string | null;
            dept_en: string | null;
          }
        | undefined)
    : undefined;

  return (
    <div className="space-y-6">
      <div className="card-surface p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#14271e]">
            {dict.member.welcome}, {pickText(lang, user.fullNameBn, user.fullNameEn)}
          </h2>
          {memberRow ? (
            <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[#5b665f]">
              <span>
                {dict.member.membershipId}:{" "}
                <strong className="text-[#14452f]">{memberRow.membership_id}</strong>
              </span>
              <span>•</span>
              <span>{pickText(lang, memberRow.dept_bn, memberRow.dept_en)}</span>
              <StatusBadge status={memberRow.status} />
            </div>
          ) : (
            <p className="mt-1 text-xs text-[#5b665f]">{user.email}</p>
          )}
        </div>

        <Link
          href="/member/profile"
          className="btn-outline inline-flex items-center gap-2 self-start px-3.5 py-2 text-xs font-semibold"
        >
          <CreditCard className="h-4 w-4 text-[#14452f]" />
          {dict.member.idCard}
        </Link>
      </div>

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card-surface p-5">
          <div className="text-xs font-medium text-[#5b665f]">
            {dict.member.totalPaid}
          </div>
          <div className="mt-2 text-2xl font-bold text-[#14452f]">
            {formatCurrency(finance.paidContributions, lang)}
          </div>
        </div>
        <div className="card-surface p-5">
          <div className="text-xs font-medium text-[#5b665f]">
            {dict.member.pendingDues}
          </div>
          <div className="mt-2 text-2xl font-bold text-amber-700">
            {formatCurrency(finance.pendingDues, lang)}
          </div>
        </div>
        <div className="card-surface p-5">
          <div className="text-xs font-medium text-[#5b665f]">
            {dict.member.welfareReceived}
          </div>
          <div className="mt-2 text-2xl font-bold text-[#1b365d]">
            {formatCurrency(finance.welfareReceived, lang)}
          </div>
        </div>
        <div className="card-surface p-5">
          <div className="text-xs font-medium text-[#5b665f]">
            {dict.member.openApps}
          </div>
          <div className="mt-2 text-2xl font-bold text-[#1b241f]">
            {formatNumber(openAppsCount, lang)}
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Quick Actions */}
        <div className="card-surface p-5 space-y-3">
          <h3 className="text-sm font-bold text-[#14271e]">
            {dict.member.quickActions}
          </h3>
          <Link
            href="/member/welfare"
            className="flex items-center justify-between rounded-md border border-[#dfe4de] bg-[#f7f8f6] p-3 text-sm font-medium hover:bg-[#eaf2ed] transition-colors"
          >
            <span className="inline-flex items-center gap-2.5">
              <Handshake className="h-4 w-4 text-[#14452f]" />
              {dict.member.newWelfareApp}
            </span>
            <ArrowRight className="h-4 w-4 text-[#5b665f]" />
          </Link>
          <Link
            href="/member/finance"
            className="flex items-center justify-between rounded-md border border-[#dfe4de] bg-[#f7f8f6] p-3 text-sm font-medium hover:bg-[#eaf2ed] transition-colors"
          >
            <span className="inline-flex items-center gap-2.5">
              <Wallet className="h-4 w-4 text-[#1b365d]" />
              {dict.member.myTransactions}
            </span>
            <ArrowRight className="h-4 w-4 text-[#5b665f]" />
          </Link>
          <Link
            href="/member/documents"
            className="flex items-center justify-between rounded-md border border-[#dfe4de] bg-[#f7f8f6] p-3 text-sm font-medium hover:bg-[#eaf2ed] transition-colors"
          >
            <span className="inline-flex items-center gap-2.5">
              <FileText className="h-4 w-4 text-[#14452f]" />
              {dict.member.myDocuments}
            </span>
            <ArrowRight className="h-4 w-4 text-[#5b665f]" />
          </Link>
        </div>

        {/* Important Notices */}
        <div className="lg:col-span-2 card-surface p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-[#14271e]">
              {dict.member.importantNotices}
            </h3>
            <Link href="/news" className="text-xs font-semibold text-[#14452f] hover:underline">
              {dict.common.viewAll}
            </Link>
          </div>
          <div className="divide-y divide-[#eef1ed]">
            {recentNotices.map((n) => (
              <Link
                key={n.slug}
                href={`/news/${n.slug}`}
                className="flex items-center justify-between gap-3 py-3 text-sm hover:text-[#14452f]"
              >
                <span className="font-medium truncate">
                  {n.is_urgent === 1 && (
                    <span className="mr-2 rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-bold text-red-800">
                      {dict.common.urgent}
                    </span>
                  )}
                  {pickText(lang, n.title_bn, n.title_en)}
                </span>
                <span className="shrink-0 text-xs text-[#5b665f]">
                  {formatDate(n.published_at || n.created_at, lang)}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

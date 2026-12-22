import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  FileText,
  Handshake,
  MapPin,
  Pin,
  ShieldCheck,
  Users,
  Wallet,
} from "lucide-react";
import { ensureBootstrapped } from "@/lib/bootstrap";
import { getDb, getSettingsMap } from "@/lib/db";
import { getLangFromCookie } from "@/lib/auth";
import { getDictionary } from "@/lib/i18n";
import { formatDate, formatNumber, pickText } from "@/lib/utils";

interface PostRow {
  id: number;
  slug: string;
  title_bn: string;
  title_en: string;
  excerpt_bn: string;
  excerpt_en: string;
  published_at: string | null;
  created_at: string;
  is_pinned: number;
  is_featured: number;
  is_urgent: number;
  category_name_bn: string;
  category_name_en: string;
  author_designation_bn: string | null;
  author_designation_en: string | null;
}

interface EventRow {
  id: number;
  title_bn: string;
  title_en: string;
  event_type: string;
  location_bn: string;
  location_en: string;
  start_at: string;
}

interface CommitteeRow {
  id: number;
  full_name_bn: string;
  full_name_en: string;
  position_bn: string;
  position_en: string;
  department_bn: string | null;
  department_en: string | null;
}

export default async function HomePage() {
  ensureBootstrapped();
  const lang = await getLangFromCookie();
  const dict = getDictionary(lang);
  const db = getDb();
  const settings = getSettingsMap();

  const memberCount = (
    db
      .prepare(`SELECT COUNT(*) AS cnt FROM members WHERE deleted_at IS NULL AND status = 'active'`)
      .get() as { cnt: number }
  ).cnt;
  const noticeCount = (
    db
      .prepare(`SELECT COUNT(*) AS cnt FROM news_posts WHERE status = 'published'`)
      .get() as { cnt: number }
  ).cnt;
  const upcomingCount = (
    db
      .prepare(`SELECT COUNT(*) AS cnt FROM events WHERE is_public = 1 AND status = 'upcoming'`)
      .get() as { cnt: number }
  ).cnt;

  const urgentPost = db
    .prepare(
      `SELECT slug, title_bn, title_en FROM news_posts
       WHERE status = 'published' AND is_urgent = 1
       ORDER BY COALESCE(published_at, created_at) DESC LIMIT 1`
    )
    .get() as { slug: string; title_bn: string; title_en: string } | undefined;

  const featuredPosts = db
    .prepare(
      `SELECT p.id, p.slug, p.title_bn, p.title_en, p.excerpt_bn, p.excerpt_en,
              p.published_at, p.created_at, p.is_pinned, p.is_featured, p.is_urgent,
              p.author_designation_bn, p.author_designation_en,
              c.name_bn AS category_name_bn, c.name_en AS category_name_en
       FROM news_posts p
       INNER JOIN news_categories c ON c.id = p.category_id
       WHERE p.status = 'published'
       ORDER BY p.is_pinned DESC, p.is_featured DESC, COALESCE(p.published_at, p.created_at) DESC
       LIMIT 5`
    )
    .all() as unknown as PostRow[];

  const upcomingEvents = db
    .prepare(
      `SELECT id, title_bn, title_en, event_type, location_bn, location_en, start_at
       FROM events
       WHERE is_public = 1 AND status = 'upcoming'
       ORDER BY start_at ASC LIMIT 3`
    )
    .all() as unknown as EventRow[];

  const committee = db
    .prepare(
      `SELECT id, full_name_bn, full_name_en, position_bn, position_en, department_bn, department_en
       FROM committee_members WHERE is_active = 1 ORDER BY display_order ASC LIMIT 4`
    )
    .all() as unknown as CommitteeRow[];

  const yearsServing = Math.max(
    1,
    new Date().getFullYear() - Number(settings.established_year || 2014)
  );

  return (
    <div>
      {/* Urgent Notice Ribbon */}
      {urgentPost && (
        <div className="bg-[#991b1b] text-white">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-sm sm:px-6 lg:px-8">
            <div className="flex items-center gap-2 font-medium">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span className="rounded bg-white/20 px-1.5 py-0.5 text-xs font-semibold">
                {dict.home.urgentBanner}
              </span>
              <span className="truncate">
                {pickText(lang, urgentPost.title_bn, urgentPost.title_en)}
              </span>
            </div>
            <Link
              href={`/news/${urgentPost.slug}`}
              className="inline-flex items-center gap-1 text-xs font-semibold underline underline-offset-4 hover:text-amber-100"
            >
              {dict.common.readMore}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      )}

      {/* Hero Section */}
      <section className="border-b border-[#dfe4de] bg-white">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#cde0d4] bg-[#eaf2ed] px-3 py-1 text-xs font-semibold text-[#14452f]">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>{dict.home.heroEyebrow}</span>
            </div>
            <h1 className="mt-5 text-3xl font-bold tracking-tight text-[#14271e] sm:text-4xl lg:text-[42px] leading-[1.3]">
              {dict.home.heroTitle}
            </h1>
            <p className="mt-4 text-base text-[#4e5a53] sm:text-lg leading-relaxed">
              {dict.home.heroSubtitle}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/news"
                className="btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm"
              >
                <FileText className="h-4 w-4" />
                {dict.home.ctaFeed}
              </Link>
              <Link
                href="/join"
                className="btn-outline inline-flex items-center gap-2 px-5 py-2.5 text-sm"
              >
                <Users className="h-4 w-4" />
                {dict.home.ctaJoin}
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2.5 text-sm font-semibold text-[#1b365d] hover:bg-[#edf1f7]"
              >
                {dict.home.ctaLogin}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          {/* Live Stats Strip */}
          <div className="mt-12 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="rounded-lg border border-[#dfe4de] bg-[#f7f8f6] p-4">
              <div className="text-2xl font-bold text-[#14452f]">
                {formatNumber(memberCount, lang)}
              </div>
              <div className="mt-1 text-xs font-medium text-[#5b665f]">
                {dict.home.statsMembers}
              </div>
            </div>
            <div className="rounded-lg border border-[#dfe4de] bg-[#f7f8f6] p-4">
              <div className="text-2xl font-bold text-[#1b365d]">
                {formatNumber(noticeCount, lang)}
              </div>
              <div className="mt-1 text-xs font-medium text-[#5b665f]">
                {dict.home.statsNotices}
              </div>
            </div>
            <div className="rounded-lg border border-[#dfe4de] bg-[#f7f8f6] p-4">
              <div className="text-2xl font-bold text-[#14452f]">
                {formatNumber(upcomingCount, lang)}
              </div>
              <div className="mt-1 text-xs font-medium text-[#5b665f]">
                {dict.home.statsEvents}
              </div>
            </div>
            <div className="rounded-lg border border-[#dfe4de] bg-[#f7f8f6] p-4">
              <div className="text-2xl font-bold text-[#1b365d]">
                {formatNumber(yearsServing, lang)}+
              </div>
              <div className="mt-1 text-xs font-medium text-[#5b665f]">
                {dict.home.statsYears}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Feed + Events Grid */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-3">
          {/* News Feed Column */}
          <div className="lg:col-span-2">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-xl font-bold text-[#1b241f]">
                {dict.home.latestNewsTitle}
              </h2>
              <Link
                href="/news"
                className="inline-flex items-center gap-1 text-sm font-semibold text-[#14452f] hover:underline"
              >
                {dict.common.viewAll}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="space-y-4">
              {featuredPosts.map((post) => (
                <article
                  key={post.id}
                  className={`card-surface p-5 transition-colors hover:border-[#b7c7bc] ${
                    post.is_urgent ? "border-l-4 border-l-[#b91c1c]" : post.is_pinned ? "border-l-4 border-l-[#14452f]" : ""
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded bg-[#edf1f7] px-2 py-0.5 font-semibold text-[#1b365d]">
                      {pickText(lang, post.category_name_bn, post.category_name_en)}
                    </span>
                    {post.is_pinned === 1 && (
                      <span className="inline-flex items-center gap-1 rounded bg-[#eaf2ed] px-2 py-0.5 font-semibold text-[#14452f]">
                        <Pin className="h-3 w-3" />
                        {dict.common.pinned}
                      </span>
                    )}
                    {post.is_urgent === 1 && (
                      <span className="rounded bg-red-50 px-2 py-0.5 font-semibold text-red-700">
                        {dict.common.urgent}
                      </span>
                    )}
                    <span className="text-[#5b665f]">
                      {formatDate(post.published_at || post.created_at, lang)}
                    </span>
                  </div>

                  <h3 className="mt-2.5 text-lg font-bold text-[#1b241f]">
                    <Link
                      href={`/news/${post.slug}`}
                      className="hover:text-[#14452f] transition-colors"
                    >
                      {pickText(lang, post.title_bn, post.title_en)}
                    </Link>
                  </h3>
                  <p className="mt-1.5 text-sm text-[#4e5a53] line-clamp-2">
                    {pickText(lang, post.excerpt_bn, post.excerpt_en)}
                  </p>
                  <div className="mt-3 flex items-center justify-between text-xs text-[#5b665f]">
                    <span>
                      {dict.news.authorLabel}:{" "}
                      {pickText(
                        lang,
                        post.author_designation_bn,
                        post.author_designation_en,
                        dict.brandName
                      )}
                    </span>
                    <Link
                      href={`/news/${post.slug}`}
                      className="font-semibold text-[#14452f] hover:underline"
                    >
                      {dict.common.readMore} →
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          </div>

          {/* Upcoming Events Sidebar */}
          <div>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-xl font-bold text-[#1b241f]">
                {dict.home.upcomingEventsTitle}
              </h2>
              <Link
                href="/events"
                className="text-sm font-semibold text-[#14452f] hover:underline"
              >
                {dict.common.viewAll}
              </Link>
            </div>

            <div className="space-y-3">
              {upcomingEvents.map((ev) => (
                <div key={ev.id} className="card-surface p-4">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#14452f]">
                    <Calendar className="h-3.5 w-3.5" />
                    <span>{formatDate(ev.start_at, lang)}</span>
                  </div>
                  <h3 className="mt-1.5 text-sm font-bold text-[#1b241f]">
                    {pickText(lang, ev.title_bn, ev.title_en)}
                  </h3>
                  <div className="mt-1.5 flex items-center gap-1.5 text-xs text-[#5b665f]">
                    <MapPin className="h-3.5 w-3.5 shrink-0" />
                    <span>{pickText(lang, ev.location_bn, ev.location_en)}</span>
                  </div>
                </div>
              ))}
              {upcomingEvents.length === 0 && (
                <div className="card-surface p-5 text-sm text-[#5b665f]">
                  {dict.events.noEvents}
                </div>
              )}
            </div>

            {/* Institutional Values Box */}
            <div className="mt-6 rounded-lg border border-[#cde0d4] bg-[#eaf2ed] p-5">
              <h3 className="text-sm font-bold text-[#14452f]">
                {dict.home.aboutTitle}
              </h3>
              <p className="mt-2 text-xs text-[#2b4a3a] leading-relaxed">
                {dict.home.aboutText}
              </p>
              <Link
                href="/about"
                className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#14452f] hover:underline"
              >
                {dict.common.readMore}
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Core Pillars */}
      <section className="border-t border-[#dfe4de] bg-white">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid gap-6 md:grid-cols-3">
            <div className="rounded-lg border border-[#dfe4de] bg-[#f7f8f6] p-5">
              <Wallet className="h-6 w-6 text-[#14452f]" />
              <h3 className="mt-3 text-base font-bold text-[#1b241f]">
                {dict.home.pillar1Title}
              </h3>
              <p className="mt-1.5 text-sm text-[#5b665f]">
                {dict.home.pillar1Desc}
              </p>
            </div>
            <div className="rounded-lg border border-[#dfe4de] bg-[#f7f8f6] p-5">
              <Handshake className="h-6 w-6 text-[#1b365d]" />
              <h3 className="mt-3 text-base font-bold text-[#1b241f]">
                {dict.home.pillar2Title}
              </h3>
              <p className="mt-1.5 text-sm text-[#5b665f]">
                {dict.home.pillar2Desc}
              </p>
            </div>
            <div className="rounded-lg border border-[#dfe4de] bg-[#f7f8f6] p-5">
              <FileText className="h-6 w-6 text-[#14452f]" />
              <h3 className="mt-3 text-base font-bold text-[#1b241f]">
                {dict.home.pillar3Title}
              </h3>
              <p className="mt-1.5 text-sm text-[#5b665f]">
                {dict.home.pillar3Desc}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Committee Preview */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-[#1b241f]">
            {dict.home.committeePreviewTitle}
          </h2>
          <Link
            href="/committee"
            className="text-sm font-semibold text-[#14452f] hover:underline"
          >
            {dict.common.viewAll} →
          </Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {committee.map((cm) => (
            <div key={cm.id} className="card-surface p-5">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#14452f] text-sm font-bold text-white">
                {cm.full_name_en
                  .split(" ")
                  .slice(0, 2)
                  .map((p) => p[0])
                  .join("")}
              </div>
              <h3 className="mt-3 text-sm font-bold text-[#1b241f]">
                {pickText(lang, cm.full_name_bn, cm.full_name_en)}
              </h3>
              <div className="mt-0.5 text-xs font-semibold text-[#14452f]">
                {pickText(lang, cm.position_bn, cm.position_en)}
              </div>
              <div className="mt-1 text-xs text-[#5b665f]">
                {pickText(lang, cm.department_bn, cm.department_en)}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

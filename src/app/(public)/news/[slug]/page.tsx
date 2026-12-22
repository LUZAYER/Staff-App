import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Eye, Pin, AlertTriangle } from "lucide-react";
import { getSupabaseAdmin } from "@/lib/supabase";
import { getLangFromCookie, hasRole, requirePageAuth } from "@/lib/auth";
import { getDictionary } from "@/lib/i18n";
import { formatDate, formatNumber, pickText } from "@/lib/utils";
import { ShareButtons } from "@/components/ShareButtons";

export default async function NewsDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const user = await requirePageAuth();
  const { slug } = await params;
  const lang = await getLangFromCookie();
  const dict = getDictionary(lang);
  const sb = getSupabaseAdmin();

  const { data: post } = await sb
    .from("news_posts")
    .select("*, news_categories(name_bn, name_en)")
    .eq("slug", slug)
    .maybeSingle();

  if (!post) notFound();

  if (
    post.status !== "published" &&
    !hasRole(user, ["super_admin", "admin", "committee_member"])
  ) {
    notFound();
  }

  await sb
    .from("news_posts")
    .update({ views_count: Number(post.views_count || 0) + 1 })
    .eq("id", post.id);

  const cat = Array.isArray(post.news_categories)
    ? post.news_categories[0]
    : post.news_categories;
  const title = pickText(lang, post.title_bn, post.title_en);
  const content = pickText(lang, post.content_bn, post.content_en);

  return (
    <article className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <Link
        href="/news"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#14452f] hover:underline mb-6"
      >
        <ArrowLeft className="h-4 w-4" />
        {dict.news.backToFeed}
      </Link>

      <div className="card-surface p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {cat && (
            <span className="rounded bg-[#edf1f7] px-2.5 py-1 font-semibold text-[#1b365d]">
              {pickText(lang, cat.name_bn, cat.name_en)}
            </span>
          )}
          {post.is_urgent && (
            <span className="inline-flex items-center gap-1 rounded bg-red-100 px-2.5 py-1 font-semibold text-red-800">
              <AlertTriangle className="h-3.5 w-3.5" />
              {dict.common.urgent}
            </span>
          )}
          {post.is_pinned && (
            <span className="inline-flex items-center gap-1 rounded bg-[#eaf2ed] px-2.5 py-1 font-semibold text-[#14452f]">
              <Pin className="h-3.5 w-3.5" />
              {dict.common.pinned}
            </span>
          )}
        </div>

        <h1 className="mt-4 text-2xl font-bold text-[#14271e] sm:text-3xl leading-[1.35]">
          {title}
        </h1>

        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-[#dfe4de] pb-4 text-xs text-[#5b665f]">
          <span>
            {dict.news.publishedOn}:{" "}
            <strong className="text-[#1b241f]">
              {formatDate(post.published_at || post.created_at, lang)}
            </strong>
          </span>
          <span>
            {dict.news.authorLabel}:{" "}
            <strong className="text-[#1b241f]">
              {pickText(
                lang,
                post.author_designation_bn,
                post.author_designation_en,
                dict.brandName
              )}
            </strong>
          </span>
          <span className="inline-flex items-center gap-1">
            <Eye className="h-3.5 w-3.5" />
            {formatNumber(Number(post.views_count || 0) + 1, lang)} {dict.news.views}
          </span>
        </div>

        <div className="mt-6 whitespace-pre-line text-[15px] text-[#28332d] leading-[1.8]">
          {content}
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-[#dfe4de] pt-5">
          <ShareButtons title={title} path={`/news/${post.slug}`} />
          <Link href="/notices" className="btn-outline px-3 py-1.5 text-xs no-print">
            {dict.nav.notices}
          </Link>
        </div>
      </div>
    </article>
  );
}

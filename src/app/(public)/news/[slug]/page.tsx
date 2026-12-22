import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Download, Eye, FileText, Pin, AlertTriangle } from "lucide-react";
import { ensureBootstrapped } from "@/lib/bootstrap";
import { getDb } from "@/lib/db";
import { getCurrentUser, getLangFromCookie, hasRole } from "@/lib/auth";
import { getDictionary } from "@/lib/i18n";
import { formatDate, formatNumber, pickText } from "@/lib/utils";
import { ShareButtons } from "@/components/ShareButtons";

export default async function NewsDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  ensureBootstrapped();
  const { slug } = await params;
  const lang = await getLangFromCookie();
  const dict = getDictionary(lang);
  const db = getDb();

  const post = db
    .prepare(
      `SELECT p.*, c.name_bn AS category_name_bn, c.name_en AS category_name_en,
              u.full_name_bn AS author_name_bn, u.full_name_en AS author_name_en
       FROM news_posts p
       INNER JOIN news_categories c ON c.id = p.category_id
       LEFT JOIN users u ON u.id = p.author_id
       WHERE p.slug = ?`
    )
    .get(slug) as
    | {
        id: number;
        slug: string;
        status: string;
        title_bn: string;
        title_en: string;
        excerpt_bn: string;
        excerpt_en: string;
        content_bn: string;
        content_en: string;
        cover_image: string | null;
        category_name_bn: string;
        category_name_en: string;
        author_designation_bn: string | null;
        author_designation_en: string | null;
        is_pinned: number;
        is_urgent: number;
        published_at: string | null;
        expires_at: string | null;
        created_at: string;
        views_count: number;
      }
    | undefined;

  if (!post) notFound();

  const user = await getCurrentUser();
  if (
    post.status !== "published" &&
    !hasRole(user, ["super_admin", "admin", "committee_member"])
  ) {
    notFound();
  }

  db.prepare(`UPDATE news_posts SET views_count = views_count + 1 WHERE id = ?`).run(
    post.id
  );

  const attachments = db
    .prepare(
      `SELECT id, original_name, mime_type, file_size, attachment_type
       FROM post_attachments WHERE post_id = ?`
    )
    .all(post.id) as Array<{
    id: number;
    original_name: string;
    mime_type: string;
    file_size: number;
    attachment_type: string;
  }>;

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
          <span className="rounded bg-[#edf1f7] px-2.5 py-1 font-semibold text-[#1b365d]">
            {pickText(lang, post.category_name_bn, post.category_name_en)}
          </span>
          {post.is_urgent === 1 && (
            <span className="inline-flex items-center gap-1 rounded bg-red-100 px-2.5 py-1 font-semibold text-red-800">
              <AlertTriangle className="h-3.5 w-3.5" />
              {dict.common.urgent}
            </span>
          )}
          {post.is_pinned === 1 && (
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
            {formatNumber((post.views_count || 0) + 1, lang)} {dict.news.views}
          </span>
        </div>

        <div className="mt-6 whitespace-pre-line text-[15px] text-[#28332d] leading-[1.8]">
          {content}
        </div>

        {attachments.length > 0 && (
          <div className="mt-8 border-t border-[#dfe4de] pt-6">
            <h2 className="text-sm font-bold text-[#1b241f] mb-3">
              {dict.news.attachments}
            </h2>
            <div className="space-y-2">
              {attachments.map((att) => (
                <a
                  key={att.id}
                  href={`/api/files/attachment/${att.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between rounded-md border border-[#dfe4de] bg-[#f7f8f6] px-4 py-2.5 text-sm hover:bg-[#eaf2ed] transition-colors"
                >
                  <span className="inline-flex items-center gap-2 font-medium text-[#1b241f]">
                    <FileText className="h-4 w-4 text-[#14452f]" />
                    {att.original_name}
                  </span>
                  <Download className="h-4 w-4 text-[#14452f]" />
                </a>
              ))}
            </div>
          </div>
        )}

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

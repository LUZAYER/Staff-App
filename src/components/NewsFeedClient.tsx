"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Bell,
  Eye,
  Pin,
  Search,
  Sparkles,
} from "lucide-react";
import { useLanguage } from "./LanguageProvider";
import { ShareButtons } from "./ShareButtons";
import { formatDate, formatNumber, pickText } from "@/lib/utils";

interface NewsCategory {
  id: number;
  slug: string;
  name_bn: string;
  name_en: string;
  badge_color: string;
}

interface NewsItem {
  id: number;
  slug: string;
  title_bn: string;
  title_en: string;
  excerpt_bn: string;
  excerpt_en: string;
  category_slug: string;
  category_name_bn: string;
  category_name_en: string;
  author_designation_bn: string | null;
  author_designation_en: string | null;
  is_pinned: number;
  is_featured: number;
  is_urgent: number;
  published_at: string | null;
  created_at: string;
  views_count: number;
}

export function NewsFeedClient({
  initialCategory = "all",
  title,
  subtitle,
}: {
  initialCategory?: string;
  title?: string;
  subtitle?: string;
}) {
  const { lang, dict } = useLanguage();
  const [items, setItems] = useState<NewsItem[]>([]);
  const [categories, setCategories] = useState<NewsCategory[]>([]);
  const [category, setCategory] = useState(initialCategory);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [pushState, setPushState] = useState<"idle" | "enabled" | "unsupported" | "error">("idle");

  const loadPosts = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        category,
        q: search,
        page: String(page),
        limit: "8",
      });
      const res = await fetch(`/api/news?${qs.toString()}`);
      const data = await res.json();
      setItems(data.items || []);
      setCategories(data.categories || []);
      setTotalPages(data.pagination?.totalPages || 1);
    } finally {
      setLoading(false);
    }
  }, [category, search, page]);

  useEffect(() => {
    const t = setTimeout(loadPosts, 150);
    return () => clearTimeout(t);
  }, [loadPosts]);

  const handleEnablePush = async () => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator) || !("PushManager" in window)) {
      setPushState("unsupported");
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        setPushState("error");
        return;
      }
      await navigator.serviceWorker.register("/sw.js");
      setPushState("enabled");
    } catch {
      setPushState("error");
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#14271e] sm:text-3xl">
            {title || dict.news.title}
          </h1>
          <p className="mt-1.5 text-sm text-[#5b665f]">
            {subtitle || dict.news.subtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={handleEnablePush}
          className="inline-flex items-center gap-2 self-start rounded-md border border-[#dfe4de] bg-white px-3 py-2 text-xs font-semibold text-[#1b365d] hover:bg-[#edf1f7] cursor-pointer"
        >
          <Bell className="h-3.5 w-3.5" />
          {pushState === "enabled"
            ? dict.news.pushEnabled
            : pushState === "unsupported"
            ? dict.news.pushUnsupported
            : dict.news.enablePush}
        </button>
      </div>

      {/* Search & Categories */}
      <div className="mt-6 card-surface p-4 space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6b766f]" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder={dict.news.searchPlaceholder}
            className="w-full rounded-md border border-[#dfe4de] bg-[#f7f8f6] py-2 pl-9 pr-3 text-sm outline-none focus:border-[#14452f] focus:bg-white"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setCategory("all");
              setPage(1);
            }}
            className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
              category === "all"
                ? "bg-[#14452f] text-white"
                : "bg-[#f1f4f0] text-[#37423c] hover:bg-[#e3e9e2]"
            }`}
          >
            {dict.news.allCategories}
          </button>
          {categories.map((cat) => (
            <button
              key={cat.slug}
              type="button"
              onClick={() => {
                setCategory(cat.slug);
                setPage(1);
              }}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                category === cat.slug
                  ? "bg-[#14452f] text-white"
                  : "bg-[#f1f4f0] text-[#37423c] hover:bg-[#e3e9e2]"
              }`}
            >
              {pickText(lang, cat.name_bn, cat.name_en)}
            </button>
          ))}
        </div>
      </div>

      {/* Feed Stream */}
      <div className="mt-6 space-y-4">
        {loading ? (
          <div className="card-surface p-10 text-center text-sm text-[#5b665f]">
            {dict.common.loading}
          </div>
        ) : items.length === 0 ? (
          <div className="card-surface p-10 text-center text-sm text-[#5b665f]">
            {dict.news.emptyState}
          </div>
        ) : (
          items.map((post) => {
            const postTitle = pickText(lang, post.title_bn, post.title_en);
            return (
              <article
                key={post.id}
                className={`card-surface p-5 sm:p-6 ${
                  post.is_urgent
                    ? "border-l-4 border-l-[#b91c1c] bg-red-50/20"
                    : post.is_pinned
                    ? "border-l-4 border-l-[#14452f]"
                    : ""
                }`}
              >
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded bg-[#edf1f7] px-2.5 py-0.5 font-semibold text-[#1b365d]">
                    {pickText(lang, post.category_name_bn, post.category_name_en)}
                  </span>
                  {post.is_urgent === 1 && (
                    <span className="inline-flex items-center gap-1 rounded bg-red-100 px-2 py-0.5 font-semibold text-red-800">
                      <AlertTriangle className="h-3 w-3" />
                      {dict.common.urgent}
                    </span>
                  )}
                  {post.is_pinned === 1 && (
                    <span className="inline-flex items-center gap-1 rounded bg-[#eaf2ed] px-2 py-0.5 font-semibold text-[#14452f]">
                      <Pin className="h-3 w-3" />
                      {dict.common.pinned}
                    </span>
                  )}
                  {post.is_featured === 1 && (
                    <span className="inline-flex items-center gap-1 rounded bg-amber-50 px-2 py-0.5 font-semibold text-amber-800">
                      <Sparkles className="h-3 w-3" />
                      {dict.common.featured}
                    </span>
                  )}
                  <span className="text-[#5b665f]">
                    {formatDate(post.published_at || post.created_at, lang)}
                  </span>
                </div>

                <h2 className="mt-3 text-xl font-bold text-[#14271e]">
                  <Link
                    href={`/news/${post.slug}`}
                    className="hover:text-[#14452f] transition-colors"
                  >
                    {postTitle}
                  </Link>
                </h2>

                <p className="mt-2 text-sm text-[#424f47] leading-relaxed">
                  {pickText(lang, post.excerpt_bn, post.excerpt_en)}
                </p>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#eef1ed] pt-3">
                  <div className="flex items-center gap-4 text-xs text-[#5b665f]">
                    <span>
                      {dict.news.authorLabel}:{" "}
                      <strong className="text-[#2d3832]">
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
                      {formatNumber(post.views_count || 0, lang)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <ShareButtons title={postTitle} path={`/news/${post.slug}`} />
                    <Link
                      href={`/news/${post.slug}`}
                      className="text-xs font-bold text-[#14452f] hover:underline"
                    >
                      {dict.common.readMore} →
                    </Link>
                  </div>
                </div>
              </article>
            );
          })
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="mt-8 flex items-center justify-between text-sm">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="btn-outline px-4 py-1.5 disabled:opacity-40 cursor-pointer"
          >
            {dict.common.previous}
          </button>
          <span className="text-xs text-[#5b665f]">
            {dict.common.page} {formatNumber(page, lang)} {dict.common.of}{" "}
            {formatNumber(totalPages, lang)}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="btn-outline px-4 py-1.5 disabled:opacity-40 cursor-pointer"
          >
            {dict.common.next}
          </button>
        </div>
      )}
    </div>
  );
}

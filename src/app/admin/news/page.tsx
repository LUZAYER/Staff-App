"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Pin, Plus, Trash2, ExternalLink } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { StatusBadge } from "@/components/StatusBadge";
import { Spinner } from "@/components/Spinner";
import { formatDate, pickText } from "@/lib/utils";

interface NewsCat {
  id: number;
  slug: string;
  name_bn: string;
  name_en: string;
}

interface PostRow {
  id: number;
  slug: string;
  title_bn: string;
  title_en: string;
  category_name_bn: string;
  category_name_en: string;
  status: string;
  is_pinned: number;
  is_featured: number;
  is_urgent: number;
  published_at: string | null;
  created_at: string;
  views_count: number;
}

export default function AdminNewsPage() {
  const { lang, dict } = useLanguage();
  const [posts, setPosts] = useState<PostRow[]>([]);
  const [categories, setCategories] = useState<NewsCat[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [form, setForm] = useState({
    categoryId: "1",
    titleBn: "",
    titleEn: "",
    excerptBn: "",
    excerptEn: "",
    contentBn: "",
    contentEn: "",
    status: "published",
    isPinned: false,
    isFeatured: false,
    isUrgent: false,
  });

  const load = useCallback(async () => {
    const res = await fetch("/api/news?scope=admin&limit=50");
    const data = await res.json();
    setPosts(data.items || []);
    setCategories(data.categories || []);
    if (data.categories?.length && form.categoryId === "1") {
      setForm((f) => ({ ...f, categoryId: String(data.categories[0].id) }));
    }
  }, [form.categoryId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch("/api/news", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          categoryId: Number(form.categoryId),
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setMsg(dict.common.success);
        setShowForm(false);
        setForm({
          ...form,
          titleBn: "",
          titleEn: "",
          excerptBn: "",
          excerptEn: "",
          contentBn: "",
          contentEn: "",
          isPinned: false,
          isFeatured: false,
          isUrgent: false,
        });
        await load();
      } else {
        setMsg(data.error || dict.common.error);
      }
    } finally {
      setSaving(false);
    }
  };

  const togglePin = async (post: PostRow) => {
    setBusyId(post.id);
    try {
      await fetch(`/api/news/${post.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPinned: !post.is_pinned }),
      });
      await load();
    } finally {
      setBusyId(null);
    }
  };

  const updateStatus = async (post: PostRow, status: string) => {
    setBusyId(post.id);
    try {
      await fetch(`/api/news/${post.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      await load();
    } finally {
      setBusyId(null);
    }
  };

  const deletePost = async (id: number) => {
    setBusyId(id);
    try {
      await fetch(`/api/news/${id}`, { method: "DELETE" });
      await load();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#14271e]">{dict.admin.news}</h2>
          <p className="text-xs text-[#5b665f]">
            {lang === "bn"
              ? "দ্বিভাষিক (বাংলা ও ইংরেজি) সংবাদ, নোটিশ ও জরুরি বিজ্ঞপ্তি প্রকাশ করুন।"
              : "Publish bilingual Bangla & English announcements, notices, and urgent alerts."}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          {dict.admin.createPost}
        </button>
      </div>

      {msg && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          {msg}
        </div>
      )}

      {showForm && (
        <form onSubmit={handleCreate} className="card-surface p-6 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#37423c] mb-1">
                {dict.common.category}
              </label>
              <select
                value={form.categoryId}
                onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                className="w-full rounded-md border border-[#dfe4de] bg-white px-3 py-2 text-sm"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {pickText(lang, c.name_bn, c.name_en)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#37423c] mb-1">
                {dict.common.status}
              </label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full rounded-md border border-[#dfe4de] bg-white px-3 py-2 text-sm"
              >
                <option value="published">{dict.status.published}</option>
                <option value="draft">{dict.status.draft}</option>
                <option value="scheduled">{dict.status.scheduled}</option>
                <option value="archived">{dict.status.archived}</option>
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <input
              required
              placeholder="শিরোনাম (বাংলা) *"
              value={form.titleBn}
              onChange={(e) => setForm({ ...form, titleBn: e.target.value })}
              className="rounded-md border border-[#dfe4de] px-3 py-2 text-sm"
            />
            <input
              required
              placeholder="Title (English) *"
              value={form.titleEn}
              onChange={(e) => setForm({ ...form, titleEn: e.target.value })}
              className="rounded-md border border-[#dfe4de] px-3 py-2 text-sm"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <input
              required
              placeholder="সংক্ষিপ্ত সারসংক্ষেপ (বাংলা) *"
              value={form.excerptBn}
              onChange={(e) => setForm({ ...form, excerptBn: e.target.value })}
              className="rounded-md border border-[#dfe4de] px-3 py-2 text-sm"
            />
            <input
              required
              placeholder="Short Excerpt (English) *"
              value={form.excerptEn}
              onChange={(e) => setForm({ ...form, excerptEn: e.target.value })}
              className="rounded-md border border-[#dfe4de] px-3 py-2 text-sm"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <textarea
              rows={5}
              required
              placeholder="বিস্তারিত বিবরণ (বাংলা) *"
              value={form.contentBn}
              onChange={(e) => setForm({ ...form, contentBn: e.target.value })}
              className="rounded-md border border-[#dfe4de] px-3 py-2 text-sm"
            />
            <textarea
              rows={5}
              required
              placeholder="Full Content (English) *"
              value={form.contentEn}
              onChange={(e) => setForm({ ...form, contentEn: e.target.value })}
              className="rounded-md border border-[#dfe4de] px-3 py-2 text-sm"
            />
          </div>

          <div className="flex flex-wrap gap-5 text-xs font-medium text-[#2d3832]">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.isPinned}
                onChange={(e) => setForm({ ...form, isPinned: e.target.checked })}
              />
              {dict.common.pinned}
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.isFeatured}
                onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })}
              />
              {dict.common.featured}
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer text-red-700">
              <input
                type="checkbox"
                checked={form.isUrgent}
                onChange={(e) => setForm({ ...form, isUrgent: e.target.checked })}
              />
              {dict.common.urgent}
            </label>
          </div>

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={saving}
              className="btn-primary inline-flex items-center gap-1.5 px-5 py-2 text-xs disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
            >
              {saving && <Spinner className="h-3.5 w-3.5" />}
              {saving ? dict.common.loading : dict.common.save}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => setShowForm(false)}
              className="btn-outline px-4 py-2 text-xs disabled:opacity-60 cursor-pointer"
            >
              {dict.common.cancel}
            </button>
          </div>
        </form>
      )}

      <div className="card-surface overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-[#f7f8f6] text-xs font-semibold text-[#5b665f]">
            <tr>
              <th className="px-4 py-3">{lang === "bn" ? "শিরোনাম" : "Title"}</th>
              <th className="px-4 py-3">{dict.common.category}</th>
              <th className="px-4 py-3">{dict.common.status}</th>
              <th className="px-4 py-3">{dict.common.date}</th>
              <th className="px-4 py-3">{dict.common.actions}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#eef1ed]">
            {posts.map((p) => (
              <tr key={p.id}>
                <td className="px-4 py-3 max-w-xs">
                  <div className="font-semibold text-[#1b241f] truncate">
                    {pickText(lang, p.title_bn, p.title_en)}
                  </div>
                  <div className="flex gap-1.5 mt-0.5 text-[10px]">
                    {p.is_pinned === 1 && (
                      <span className="rounded bg-[#eaf2ed] px-1.5 text-[#14452f] font-semibold">
                        {dict.common.pinned}
                      </span>
                    )}
                    {p.is_urgent === 1 && (
                      <span className="rounded bg-red-100 px-1.5 text-red-700 font-semibold">
                        {dict.common.urgent}
                      </span>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3 text-xs">
                  {pickText(lang, p.category_name_bn, p.category_name_en)}
                </td>
                <td className="px-4 py-3">
                  <StatusBadge status={p.status} />
                </td>
                <td className="px-4 py-3 text-xs text-[#5b665f]">
                  {formatDate(p.published_at || p.created_at, lang)}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={busyId === p.id}
                      onClick={() => togglePin(p)}
                      title="Toggle Pin"
                      className={`rounded border p-1.5 disabled:opacity-50 cursor-pointer ${
                        p.is_pinned
                          ? "border-[#14452f] bg-[#eaf2ed] text-[#14452f]"
                          : "border-[#dfe4de] text-[#5b665f]"
                      }`}
                    >
                      {busyId === p.id ? <Spinner className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
                    </button>
                    {p.status !== "published" && (
                      <button
                        type="button"
                        disabled={busyId === p.id}
                        onClick={() => updateStatus(p, "published")}
                        className="rounded bg-[#14452f] px-2 py-1 text-[11px] font-semibold text-white disabled:opacity-50 cursor-pointer"
                      >
                        {dict.status.published}
                      </button>
                    )}
                    <Link
                      href={`/news/${p.slug}`}
                      className="rounded border border-[#dfe4de] p-1.5 text-[#1b365d]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Link>
                    <button
                      type="button"
                      disabled={busyId === p.id}
                      onClick={() => deletePost(p.id)}
                      className="rounded border border-red-200 p-1.5 text-red-700 hover:bg-red-50 disabled:opacity-50 cursor-pointer"
                    >
                      {busyId === p.id ? <Spinner className="h-3.5 w-3.5" /> : <Trash2 className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

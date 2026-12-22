"use client";

import { useState, useEffect, useCallback } from "react";
import { Plus, CheckCircle2 } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { StatusBadge } from "@/components/StatusBadge";
import { Spinner } from "@/components/Spinner";
import { formatCurrency, formatDate } from "@/lib/utils";

interface WelfareApp {
  id: number;
  app_id: string;
  category: string;
  subject: string;
  description: string;
  requested_amount: number;
  approved_amount: number;
  status: string;
  admin_response: string | null;
  created_at: string;
}

export default function MemberWelfarePage() {
  const { lang, dict } = useLanguage();
  const [items, setItems] = useState<WelfareApp[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    category: "medical_assistance",
    subject: "",
    description: "",
    requestedAmount: "0",
  });
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; msg: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/welfare");
      const data = await res.json();
      setItems(data.items || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/welfare", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: form.category,
          subject: form.subject,
          description: form.description,
          requestedAmount: Number(form.requestedAmount || 0),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || dict.common.error);
      setFeedback({
        type: "ok",
        msg: `${dict.common.success} (${data.appId})`,
      });
      setForm({
        category: "medical_assistance",
        subject: "",
        description: "",
        requestedAmount: "0",
      });
      setShowForm(false);
      await load();
    } catch (err) {
      setFeedback({
        type: "err",
        msg: err instanceof Error ? err.message : dict.common.error,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const catLabels = dict.welfareCategories as Record<string, string>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#14271e]">
            {dict.member.myWelfare}
          </h2>
          <p className="text-xs text-[#5b665f]">
            {lang === "bn"
              ? "চিকিৎসা সহায়তা, জরুরি অনুদান বা যেকোনো পরামর্শের আবেদন জমা দিন ও ট্র্যাক করুন।"
              : "Submit and track medical assistance, emergency support, or welfare requests."}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="btn-primary inline-flex items-center gap-2 px-4 py-2 text-sm cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          {dict.member.newWelfareApp}
        </button>
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-md border px-4 py-3 text-sm ${
            feedback.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-800"
          }`}
        >
          {feedback.type === "ok" && <CheckCircle2 className="h-4 w-4" />}
          <span>{feedback.msg}</span>
        </div>
      )}

      {showForm && (
        <form onSubmit={handleSubmit} className="card-surface p-6 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#37423c] mb-1">
                {dict.common.category} *
              </label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full rounded-md border border-[#dfe4de] bg-white px-3 py-2 text-sm"
              >
                {Object.entries(catLabels).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#37423c] mb-1">
                {lang === "bn" ? "আবেদিত অর্থ (টাকা)" : "Requested Amount (BDT)"}
              </label>
              <input
                type="number"
                min="0"
                step="100"
                value={form.requestedAmount}
                onChange={(e) =>
                  setForm({ ...form, requestedAmount: e.target.value })
                }
                className="w-full rounded-md border border-[#dfe4de] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#37423c] mb-1">
              {dict.contact.subjectLabel} *
            </label>
            <input
              required
              value={form.subject}
              onChange={(e) => setForm({ ...form, subject: e.target.value })}
              className="w-full rounded-md border border-[#dfe4de] px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#37423c] mb-1">
              {dict.common.description} *
            </label>
            <textarea
              rows={4}
              required
              minLength={10}
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
              className="w-full rounded-md border border-[#dfe4de] px-3 py-2 text-sm"
            />
          </div>

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={submitting}
              className="btn-primary inline-flex items-center gap-2 px-5 py-2 text-sm disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
            >
              {submitting && <Spinner className="h-3.5 w-3.5" />}
              {submitting ? dict.common.loading : dict.common.submit}
            </button>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="btn-outline px-4 py-2 text-sm cursor-pointer"
            >
              {dict.common.cancel}
            </button>
          </div>
        </form>
      )}

      <div className="space-y-4">
        {loading ? (
          <div className="card-surface p-8 text-center text-sm text-[#5b665f]">
            {dict.common.loading}
          </div>
        ) : items.length === 0 ? (
          <div className="card-surface p-8 text-center text-sm text-[#5b665f]">
            {dict.common.noData}
          </div>
        ) : (
          items.map((w) => (
            <div key={w.id} className="card-surface p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-mono font-semibold text-[#1b365d]">
                    {w.app_id}
                  </span>
                  <span className="rounded bg-[#f1f4f0] px-2 py-0.5 text-[#37423c]">
                    {catLabels[w.category] || w.category}
                  </span>
                  <StatusBadge status={w.status} />
                </div>
                <span className="text-xs text-[#5b665f]">
                  {formatDate(w.created_at, lang)}
                </span>
              </div>

              <h3 className="mt-2.5 text-base font-bold text-[#14271e]">
                {w.subject}
              </h3>
              <p className="mt-1 text-sm text-[#4e5a53]">{w.description}</p>

              <div className="mt-3 flex flex-wrap gap-5 text-xs text-[#37423c]">
                {w.requested_amount > 0 && (
                  <span>
                    {lang === "bn" ? "আবেদিত:" : "Requested:"}{" "}
                    <strong>{formatCurrency(w.requested_amount, lang)}</strong>
                  </span>
                )}
                {w.approved_amount > 0 && (
                  <span className="text-[#14452f]">
                    {lang === "bn" ? "অনুমোদিত:" : "Approved:"}{" "}
                    <strong>{formatCurrency(w.approved_amount, lang)}</strong>
                  </span>
                )}
              </div>

              {w.admin_response && (
                <div className="mt-3 rounded-md border border-[#cde0d4] bg-[#eaf2ed] px-3.5 py-2.5 text-xs text-[#1f3d2f]">
                  <strong>
                    {lang === "bn" ? "কমিটির মন্তব্য:" : "Committee Response:"}
                  </strong>{" "}
                  {w.admin_response}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

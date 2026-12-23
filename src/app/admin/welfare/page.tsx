"use client";

import { useState, useEffect, useCallback } from "react";
import { Check, CheckCheck, X } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { StatusBadge } from "@/components/StatusBadge";
import { Spinner } from "@/components/Spinner";
import { formatCurrency, formatDate, pickText } from "@/lib/utils";

interface WelfareRow {
  id: number;
  app_id: string;
  member_name_bn: string;
  member_name_en: string;
  membership_id: string;
  category: string;
  subject: string;
  description: string;
  requested_amount: number;
  approved_amount: number;
  status: string;
  admin_response: string | null;
  created_at: string;
}

export default function AdminWelfarePage() {
  const { lang, dict } = useLanguage();
  const [items, setItems] = useState<WelfareRow[]>([]);
  const [selected, setSelected] = useState<WelfareRow | null>(null);
  const [approvedAmount, setApprovedAmount] = useState("0");
  const [remarks, setRemarks] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/welfare");
    const data = await res.json();
    setItems(data.items || []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openReview = (row: WelfareRow) => {
    setSelected(row);
    setApprovedAmount(String(row.approved_amount || row.requested_amount || 0));
    setRemarks(row.admin_response || "");
  };

  const applyDecision = async (nextStatus: "approved" | "completed" | "rejected", disburseNow = false) => {
    if (!selected) return;
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch(`/api/welfare/${selected.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: nextStatus,
          approvedAmount: Number(approvedAmount || 0),
          adminResponse: remarks.trim() || null,
          disburseNow,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setMsg(
          disburseNow && data.disbursedTx
            ? lang === "bn"
              ? `অনুমোদিত ও পরিশোধিত! হিসাব খাতায় যুক্ত হয়েছে (${data.disbursedTx.refId})`
              : `Approved & Paid! Recorded in Finance Ledger (${data.disbursedTx.refId})`
            : dict.common.success
        );
        setSelected(null);
        await load();
      } else {
        setMsg(data.error || dict.common.error);
      }
    } finally {
      setSaving(false);
    }
  };

  const catLabels = dict.welfareCategories as Record<string, string>;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[#14271e]">{dict.admin.welfare}</h2>
        <p className="text-xs text-[#5b665f]">
          {lang === "bn"
            ? "আবেদন পর্যালোচনা করুন, অনুমোদন দিন বা সরাসরি পরিশোধিত হিসেবে চিহ্নিত করুন।"
            : "Review requests, approve them, or mark as Approved & Paid directly."}
        </p>
      </div>

      {msg && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          {msg}
        </div>
      )}

      {selected && (
        <div className="card-surface p-5 space-y-4 border-l-4 border-l-[#14452f]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-xs font-mono text-[#1b365d]">{selected.app_id}</div>
              <h3 className="text-base font-bold text-[#14271e]">{selected.subject}</h3>
              <p className="text-xs text-[#5b665f]">
                {pickText(lang, selected.member_name_bn, selected.member_name_en)} ({selected.membership_id})
              </p>
            </div>
            <StatusBadge status={selected.status} />
          </div>

          <p className="text-sm text-[#37423c] bg-[#f7f8f6] p-3 rounded-md">
            {selected.description}
          </p>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold mb-1">
                {lang === "bn" ? "অনুমোদিত অর্থ (৳)" : "Approved Amount (BDT)"}
              </label>
              <input
                type="number"
                min="0"
                value={approvedAmount}
                onChange={(e) => setApprovedAmount(e.target.value)}
                className="w-full rounded-md border border-[#dfe4de] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                {lang === "bn" ? "মন্তব্য (ঐচ্ছিক)" : "Remarks (Optional)"}
              </label>
              <input
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder={lang === "bn" ? "সদস্যের জন্য ঐচ্ছিক মন্তব্য..." : "Optional note visible to member..."}
                className="w-full rounded-md border border-[#dfe4de] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => applyDecision("approved", false)}
              className="btn-outline inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#14452f] disabled:opacity-50 cursor-pointer"
            >
              {saving ? <Spinner className="h-3.5 w-3.5" /> : <Check className="h-3.5 w-3.5" />}
              {lang === "bn" ? "শুধু অনুমোদন করুন" : "Approve"}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => applyDecision("completed", Number(approvedAmount) > 0)}
              className="btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs disabled:opacity-50 cursor-pointer"
            >
              {saving ? <Spinner className="h-3.5 w-3.5" /> : <CheckCheck className="h-3.5 w-3.5" />}
              {lang === "bn" ? "অনুমোদন ও পরিশোধিত" : "Approved & Paid"}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => applyDecision("rejected", false)}
              className="inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700 disabled:opacity-50 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
              {dict.status.rejected}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => setSelected(null)}
              className="btn-outline px-4 py-2 text-xs cursor-pointer"
            >
              {dict.common.cancel}
            </button>
          </div>
        </div>
      )}

      <div className="card-surface overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-[#f7f8f6] text-xs font-semibold text-[#5b665f]">
            <tr>
              <th className="px-4 py-3">ID</th>
              <th className="px-4 py-3">{lang === "bn" ? "সদস্য" : "Member"}</th>
              <th className="px-4 py-3">{dict.contact.subjectLabel}</th>
              <th className="px-4 py-3">{dict.common.amount}</th>
              <th className="px-4 py-3">{dict.common.status}</th>
              <th className="px-4 py-3">{dict.common.actions}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#eef1ed]">
            {items.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-xs text-[#5b665f]">
                  {dict.common.noData}
                </td>
              </tr>
            ) : (
              items.map((w) => (
                <tr key={w.id}>
                  <td className="px-4 py-3 font-mono text-xs text-[#1b365d]">{w.app_id}</td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-xs">
                      {pickText(lang, w.member_name_bn, w.member_name_en)}
                    </div>
                    <div className="text-[11px] text-[#5b665f]">{w.membership_id}</div>
                  </td>
                  <td className="px-4 py-3 max-w-xs">
                    <div className="text-xs font-medium truncate">{w.subject}</div>
                    <div className="text-[11px] text-[#5b665f]">
                      {catLabels[w.category] || w.category} • {formatDate(w.created_at, lang)}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs font-semibold">
                    {w.requested_amount > 0 ? formatCurrency(w.requested_amount, lang) : "—"}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={w.status} />
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => openReview(w)}
                      className="btn-outline px-3 py-1 text-xs cursor-pointer"
                    >
                      {dict.common.view}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

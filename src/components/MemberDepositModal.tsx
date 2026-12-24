"use client";

import { useEffect, useState } from "react";
import { X, CheckCircle2, AlertCircle, Phone, Building2, Calendar, Briefcase } from "lucide-react";
import { Spinner } from "./Spinner";
import { formatCurrency, formatDate, pickText } from "@/lib/utils";

interface DepositItem {
  id: number;
  period_month: string;
  amount: number;
  status: string;
  paid_at: string | null;
  notes: string | null;
}

interface DepositHistoryResponse {
  member: {
    id: number;
    membership_id: string;
    full_name_bn: string;
    full_name_en: string;
    designation_bn: string | null;
    designation_en: string | null;
    department_name_bn?: string | null;
    department_name_en?: string | null;
    workplace?: string | null;
    joining_date?: string | null;
    membership_category?: string | null;
    phone: string;
    photo_url: string | null;
  };
  paid: DepositItem[];
  missing: DepositItem[];
  totalPaid: number;
  totalMissing: number;
}

export function MemberDepositModal({
  memberId,
  lang,
  onClose,
}: {
  memberId: number;
  lang: "bn" | "en";
  onClose: () => void;
}) {
  const [data, setData] = useState<DepositHistoryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch(`/api/members/${memberId}/deposits`)
      .then((r) => r.json().then((d) => ({ ok: r.ok, d })))
      .then(({ ok, d }) => {
        if (!active) return;
        if (!ok) setError(d.error || "Failed to load history.");
        else setData(d);
      })
      .catch(() => active && setError("Network error."))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [memberId]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 no-print">
      <div className="card-surface w-full max-w-lg max-h-[88vh] flex flex-col overflow-hidden shadow-xl">
        <div className="flex items-center justify-between border-b border-[#dfe4de] px-5 py-4">
          <h3 className="text-lg font-bold text-[#14271e]">
            {lang === "bn" ? "মাসিক চাঁদার বিবরণী" : "Monthly Deposit History"}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-[#5b665f] hover:bg-[#f1f4f0] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-12 gap-3 text-sm text-[#5b665f]">
              <Spinner className="h-7 w-7 text-[#14452f]" />
              <span>{lang === "bn" ? "লোড হচ্ছে..." : "Loading..."}</span>
            </div>
          ) : error || !data ? (
            <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
              {error || "No data found."}
            </div>
          ) : (
            <>
              {/* Member Info */}
              <div className="flex items-center gap-4">
                {data.member.photo_url ? (
                  <img
                    src={data.member.photo_url}
                    alt=""
                    className="h-16 w-16 rounded-full border border-[#dfe4de] object-cover shrink-0"
                  />
                ) : (
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-[#14452f] text-xl font-bold text-white">
                    {(data.member.full_name_en || data.member.full_name_bn || "S").slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="text-lg font-bold text-[#14271e] truncate">
                    {pickText(lang, data.member.full_name_bn, data.member.full_name_en)}
                  </div>
                  <div className="font-mono text-xs font-semibold text-[#1b365d]">
                    {data.member.membership_id}
                  </div>
                  <div className="flex items-center gap-1.5 text-sm text-[#5b665f] mt-0.5">
                    <Phone className="h-3.5 w-3.5 text-[#14452f]" />
                    <span>{data.member.phone}</span>
                  </div>
                </div>
              </div>

              {/* Additional Member Details */}
              {(data.member.designation_bn ||
                data.member.designation_en ||
                data.member.department_name_bn ||
                data.member.department_name_en ||
                data.member.workplace ||
                data.member.joining_date) && (
                <div className="grid gap-2 rounded-xl border border-[#dfe4de] bg-[#f7f8f6] p-3.5 text-xs text-[#37423c]">
                  {(data.member.designation_bn || data.member.designation_en) && (
                    <div className="flex items-center gap-2">
                      <Briefcase className="h-3.5 w-3.5 shrink-0 text-[#14452f]" />
                      <span>
                        <strong>{lang === "bn" ? "পদবি:" : "Designation:"}</strong>{" "}
                        {pickText(lang, data.member.designation_bn || "", data.member.designation_en || "")}
                      </span>
                    </div>
                  )}
                  {(data.member.department_name_bn || data.member.department_name_en) && (
                    <div className="flex items-center gap-2">
                      <Building2 className="h-3.5 w-3.5 shrink-0 text-[#14452f]" />
                      <span>
                        <strong>{lang === "bn" ? "বিভাগ:" : "Department:"}</strong>{" "}
                        {pickText(lang, data.member.department_name_bn || "", data.member.department_name_en || "")}
                      </span>
                    </div>
                  )}
                  {data.member.workplace && (
                    <div className="flex items-center gap-2">
                      <Building2 className="h-3.5 w-3.5 shrink-0 text-[#1b365d]" />
                      <span>
                        <strong>{lang === "bn" ? "কর্মস্থল:" : "Workplace:"}</strong>{" "}
                        {data.member.workplace}
                      </span>
                    </div>
                  )}
                  {data.member.joining_date && (
                    <div className="flex items-center gap-2">
                      <Calendar className="h-3.5 w-3.5 shrink-0 text-[#14452f]" />
                      <span>
                        <strong>{lang === "bn" ? "যোগদান:" : "Joined:"}</strong>{" "}
                        {formatDate(data.member.joining_date, lang)}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* Totals */}
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                  <div className="text-xs font-semibold text-emerald-800">
                    {lang === "bn" ? "মোট পরিশোধিত" : "Total Paid"} ({data.paid.length})
                  </div>
                  <div className="mt-1 text-xl font-bold text-emerald-900">
                    {formatCurrency(data.totalPaid, lang)}
                  </div>
                </div>
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                  <div className="text-xs font-semibold text-amber-800">
                    {lang === "bn" ? "মোট বকেয়া / বাকি" : "Missing / Due"} ({data.missing.length})
                  </div>
                  <div className="mt-1 text-xl font-bold text-amber-900">
                    {formatCurrency(data.totalMissing, lang)}
                  </div>
                </div>
              </div>

              {/* Missing / Due Deposits */}
              <div>
                <h4 className="flex items-center gap-1.5 text-sm font-bold text-amber-800 mb-2">
                  <AlertCircle className="h-4 w-4" />
                  {lang === "bn" ? "বকেয়া মাসসমূহ" : "Missing / Due Months"}
                </h4>
                {data.missing.length === 0 ? (
                  <p className="text-sm text-[#5b665f] rounded-lg bg-[#f7f8f6] p-3">
                    {lang === "bn" ? "কোনো বকেয়া চাঁদা নেই।" : "No missing deposits!"}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {data.missing.map((d) => (
                      <div
                        key={d.id}
                        className="flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50/50 px-4 py-3 text-sm"
                      >
                        <span className="font-bold text-[#14271e]">{d.period_month}</span>
                        <span className="font-bold text-amber-800">{formatCurrency(d.amount, lang)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Paid Deposits */}
              <div>
                <h4 className="flex items-center gap-1.5 text-sm font-bold text-emerald-800 mb-2">
                  <CheckCircle2 className="h-4 w-4" />
                  {lang === "bn" ? "পরিশোধিত মাসসমূহ" : "Paid Months"}
                </h4>
                {data.paid.length === 0 ? (
                  <p className="text-sm text-[#5b665f] rounded-lg bg-[#f7f8f6] p-3">
                    {lang === "bn" ? "এখনো কোনো পরিশোধের রেকর্ড নেই।" : "No paid deposits recorded yet."}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {data.paid.map((d) => (
                      <div
                        key={d.id}
                        className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50/40 px-4 py-3 text-sm"
                      >
                        <div>
                          <div className="font-bold text-[#14271e]">{d.period_month}</div>
                          {d.paid_at && (
                            <div className="text-xs text-[#5b665f]">{formatDate(d.paid_at, lang)}</div>
                          )}
                        </div>
                        <span className="font-bold text-emerald-800">{formatCurrency(d.amount, lang)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

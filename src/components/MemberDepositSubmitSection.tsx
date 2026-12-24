"use client";

import { Paperclip } from "lucide-react";
import { useLanguage } from "./LanguageProvider";
import { StatusBadge } from "./StatusBadge";
import { formatCurrency, formatDate } from "@/lib/utils";

export interface MemberContributionRow {
  id: number;
  period_month: string;
  amount: number;
  status: string;
  paid_at: string | null;
  submitted_at: string | null;
  payment_method: string | null;
  paid_to_member_id: number | null;
  paid_to_name: string | null;
  payment_ref: string | null;
  attachment_url?: string | null;
  attachment_name?: string | null;
  notes: string | null;
}

const METHOD_LABELS: Record<string, { bn: string; en: string }> = {
  cash: { bn: "নগদ (Cash)", en: "Cash" },
  bkash: { bn: "বিকাশ (bKash)", en: "bKash" },
  nagad: { bn: "নগদ (Nagad)", en: "Nagad" },
  rocket: { bn: "রকেট (Rocket)", en: "Rocket" },
  bank: { bn: "ব্যাংক ট্রান্সফার", en: "Bank Transfer" },
  cheque: { bn: "চেক", en: "Cheque" },
  other: { bn: "অন্যান্য", en: "Other" },
};

function methodLabel(method: string | null, lang: "bn" | "en") {
  if (!method) return "";
  const found = METHOD_LABELS[method];
  return found ? (lang === "bn" ? found.bn : found.en) : method;
}

export function MemberDepositSubmitSection({
  initialContributions,
}: {
  initialContributions: MemberContributionRow[];
}) {
  const { lang, dict } = useLanguage();

  return (
    <div className="card-surface overflow-hidden">
      <div className="border-b border-[#dfe4de] px-5 py-4">
        <h2 className="text-base sm:text-lg font-bold text-[#14271e]">
          {dict.member.myContributions}
        </h2>
      </div>

      {initialContributions.length === 0 ? (
        <div className="px-5 py-10 text-center text-sm text-[#5b665f]">
          {dict.common.noData}
        </div>
      ) : (
        <div className="divide-y divide-[#eef1ed]">
          {initialContributions.map((c) => (
            <div key={c.id} className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="text-base font-bold text-[#14271e]">
                    {c.period_month}
                  </span>
                  <span className="text-base font-bold text-[#14452f]">
                    {formatCurrency(Number(c.amount), lang)}
                  </span>
                  <StatusBadge status={c.status} />
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#5b665f]">
                  {c.paid_at && (
                    <span>
                      {lang === "bn" ? "পরিশোধের তারিখ:" : "Paid:"}{" "}
                      {formatDate(c.paid_at, lang)}
                    </span>
                  )}
                  {c.payment_method && (
                    <span className="font-medium text-[#1b365d]">
                      {methodLabel(c.payment_method, lang)}
                    </span>
                  )}
                  {c.paid_to_name && (
                    <span>
                      {lang === "bn" ? "প্রাপক:" : "Paid to:"}{" "}
                      <strong className="text-[#14271e]">{c.paid_to_name}</strong>
                    </span>
                  )}
                  {c.payment_ref && (
                    <span className="font-mono">
                      {lang === "bn" ? "রেফ:" : "Ref:"} {c.payment_ref}
                    </span>
                  )}
                  {c.attachment_url && (
                    <a
                      href={c.attachment_url}
                      target="_blank"
                      rel="noreferrer"
                      download={c.attachment_name || `deposit-${c.period_month}`}
                      className="inline-flex items-center gap-1 rounded bg-[#edf1f7] px-2 py-0.5 text-[11px] font-semibold text-[#1b365d] hover:underline"
                    >
                      <Paperclip className="h-3 w-3" />
                      {c.attachment_name || (lang === "bn" ? "সংযুক্তি" : "Attachment")}
                    </a>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

"use client";

import { useLanguage } from "./LanguageProvider";
import { cn } from "@/lib/utils";

const STATUS_STYLES: Record<string, string> = {
  active: "bg-emerald-50 text-emerald-800 border-emerald-200",
  approved: "bg-emerald-50 text-emerald-800 border-emerald-200",
  completed: "bg-emerald-50 text-emerald-800 border-emerald-200",
  published: "bg-emerald-50 text-emerald-800 border-emerald-200",
  posted: "bg-emerald-50 text-emerald-800 border-emerald-200",
  paid: "bg-emerald-50 text-emerald-800 border-emerald-200",
  income: "bg-emerald-50 text-emerald-800 border-emerald-200",
  reconciled: "bg-blue-50 text-blue-800 border-blue-200",
  submitted: "bg-amber-50 text-amber-800 border-amber-200",
  under_review: "bg-blue-50 text-blue-800 border-blue-200",
  info_required: "bg-amber-50 text-amber-800 border-amber-200",
  pending: "bg-amber-50 text-amber-800 border-amber-200",
  scheduled: "bg-indigo-50 text-indigo-800 border-indigo-200",
  draft: "bg-slate-100 text-slate-700 border-slate-200",
  archived: "bg-slate-100 text-slate-600 border-slate-200",
  inactive: "bg-slate-100 text-slate-600 border-slate-200",
  retired: "bg-slate-100 text-slate-700 border-slate-200",
  waived: "bg-slate-100 text-slate-700 border-slate-200",
  upcoming: "bg-emerald-50 text-emerald-800 border-emerald-200",
  ongoing: "bg-blue-50 text-blue-800 border-blue-200",
  rejected: "bg-red-50 text-red-800 border-red-200",
  suspended: "bg-red-50 text-red-800 border-red-200",
  reversed: "bg-red-50 text-red-800 border-red-200",
  cancelled: "bg-red-50 text-red-800 border-red-200",
  expense: "bg-red-50 text-red-800 border-red-200",
};

export function StatusBadge({
  status,
  className,
}: {
  status: string;
  className?: string;
}) {
  const { dict } = useLanguage();
  const labelMap = dict.status as Record<string, string>;
  const label = labelMap[status] || status.replace(/_/g, " ");
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium",
        STATUS_STYLES[status] || "bg-slate-100 text-slate-700 border-slate-200",
        className
      )}
    >
      {label}
    </span>
  );
}

"use client";

import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { StatusBadge } from "@/components/StatusBadge";
import { formatCurrency, formatDate } from "@/lib/utils";

interface Installment {
  id: number;
  installment_no: number;
  due_month: string;
  amount: number;
  is_penalty: boolean;
  status: string;
  paid_at: string | null;
}

interface LoanRow {
  id: number;
  loan_code: string;
  principal_amount: number;
  monthly_emi: number;
  total_payable: number;
  total_paid: number;
  issued_date: string;
  due_date_12m: string;
  status: string;
  installments: Installment[];
}

export default function MemberLoansPage() {
  const { lang, dict } = useLanguage();
  const [loans, setLoans] = useState<LoanRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/loans")
      .then((r) => r.json())
      .then((d) => setLoans(d.items || []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-bold text-[#14271e]">
          {lang === "bn" ? "আমার ঋণ ও কিস্তি" : "My Loans & EMI"}
        </h2>
        <p className="text-sm text-[#5b665f]">
          {lang === "bn"
            ? "১০ মাসের মাসিক কিস্তির বিবরণ। ১২ মাসের মধ্যে পরিশোধ না করলে ১০% বৃদ্ধি প্রযোজ্য।"
            : "10-month EMI schedule. 10% increase applies if unpaid after 12 months."}
        </p>
      </div>

      {loading ? (
        <div className="card-surface p-10 text-center text-sm text-[#5b665f]">{dict.common.loading}</div>
      ) : loans.length === 0 ? (
        <div className="card-surface p-10 text-center text-sm text-[#5b665f]">
          {lang === "bn" ? "আপনার কোনো চলমান ঋণ নেই।" : "You have no active loans."}
        </div>
      ) : (
        loans.map((loan) => {
          const remaining = Math.max(0, loan.total_payable - loan.total_paid);
          return (
            <div key={loan.id} className="card-surface p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-mono text-xs text-[#1b365d]">{loan.loan_code}</div>
                  <div className="text-sm text-[#5b665f]">
                    {lang === "bn" ? "শেষ তারিখ (১২ মাস):" : "12m Deadline:"} {formatDate(loan.due_date_12m, lang)}
                  </div>
                </div>
                <StatusBadge status={loan.status === "overdue" ? "rejected" : loan.status} />
              </div>

              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-lg bg-[#f7f8f6] p-3">
                  <div className="text-xs text-[#5b665f]">{lang === "bn" ? "মাসিক কিস্তি" : "Monthly EMI"}</div>
                  <div className="font-bold text-lg text-[#14452f]">{formatCurrency(loan.monthly_emi, lang)}</div>
                </div>
                <div className="rounded-lg bg-amber-50 p-3">
                  <div className="text-xs text-amber-800">{lang === "bn" ? "বাকি আছে" : "Remaining"}</div>
                  <div className="font-bold text-lg text-amber-900">{formatCurrency(remaining, lang)}</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                {loan.installments.map((inst) => (
                  <div
                    key={inst.id}
                    className={`rounded-lg border p-3 text-xs ${
                      inst.status === "paid" ? "border-emerald-200 bg-emerald-50/50" : "border-[#dfe4de]"
                    }`}
                  >
                    <div className="font-bold">
                      {inst.is_penalty
                        ? lang === "bn" ? "১০% বৃদ্ধি" : "10% Penalty"
                        : `${lang === "bn" ? "কিস্তি" : "EMI"} #${inst.installment_no}`}
                    </div>
                    <div className="text-[11px] text-[#5b665f]">{inst.due_month}</div>
                    <div className="mt-1 font-bold text-sm">{formatCurrency(inst.amount, lang)}</div>
                    {inst.status === "paid" && (
                      <div className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                        <Check className="h-3 w-3" /> {dict.member.paid}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}

"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Plus } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { StatusBadge } from "@/components/StatusBadge";
import { Spinner } from "@/components/Spinner";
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
  notes: string | null;
  installments: Installment[];
}

export default function MemberLoansPage() {
  const { lang, dict } = useLanguage();
  const [loans, setLoans] = useState<LoanRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [amount, setAmount] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/loans");
      const data = await res.json();
      setLoans(data.items || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const emiPreview = Number(amount) > 0 ? Math.round((Number(amount) / 10) * 100) / 100 : 0;

  const handleRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setMsg(null);
    setErr(null);
    try {
      const res = await fetch("/api/loans/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: Number(amount), notes }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || dict.common.error);
      setMsg(
        lang === "bn"
          ? `আপনার ঋণের আবেদন (${data.loanCode}) অ্যাডমিনের কাছে পাঠানো হয়েছে!`
          : `Loan request (${data.loanCode}) submitted for admin approval!`
      );
      setShowForm(false);
      setAmount("");
      setNotes("");
      await load();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : dict.common.error);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-[#14271e]">
            {lang === "bn" ? "ঋণ ও কিস্তি (EMI)" : "Loans & EMI"}
          </h2>
          <p className="text-sm text-[#5b665f]">
            {lang === "bn"
              ? "নতুন ঋণের আবেদন করুন। ১০ মাসের মাসিক কিস্তি; ১২ মাসের পর ১০% বৃদ্ধি প্রযোজ্য।"
              : "Request a loan. Repay over 10 monthly EMIs; 10% increase applies after 12 months."}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="btn-primary min-h-[46px] inline-flex items-center gap-2 px-5 py-2.5 text-sm cursor-pointer"
        >
          <Plus className="h-5 w-5" />
          {lang === "bn" ? "ঋণের আবেদন করুন" : "Request a Loan"}
        </button>
      </div>

      {msg && <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-sm font-medium text-emerald-800">{msg}</div>}
      {err && <div className="rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm font-medium text-red-800">{err}</div>}

      {showForm && (
        <form onSubmit={handleRequest} className="card-surface p-5 space-y-4">
          <h3 className="text-base font-bold text-[#14271e]">
            {lang === "bn" ? "নতুন ঋণের আবেদন" : "Submit Loan Request"}
          </h3>
          <div>
            <label className="block text-sm font-bold mb-1.5">
              {lang === "bn" ? "প্রয়োজনীয় টাকার পরিমাণ (৳) *" : "Requested Loan Amount (BDT) *"}
            </label>
            <input
              type="number"
              required
              min="100"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="10000"
              className="w-full min-h-[48px] rounded-xl border border-[#dfe4de] px-4 text-base"
            />
            {emiPreview > 0 && (
              <div className="mt-1.5 text-sm font-semibold text-[#14452f]">
                {lang === "bn"
                  ? `আনুমানিক ১০ মাসের মাসিক কিস্তি: ${formatCurrency(emiPreview, lang)} / মাস`
                  : `Estimated 10-month EMI: ${formatCurrency(emiPreview, lang)} / month`}
              </div>
            )}
          </div>
          <div>
            <label className="block text-sm font-bold mb-1.5">
              {lang === "bn" ? "কারণ / মন্তব্য (ঐচ্ছিক)" : "Reason / Remarks (Optional)"}
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-xl border border-[#dfe4de] px-4 py-2.5 text-base"
            />
          </div>
          <div className="flex gap-3">
            <button
              type="submit"
              disabled={submitting}
              className="btn-primary min-h-[46px] inline-flex items-center gap-2 px-6 py-2 text-sm disabled:opacity-60 cursor-pointer"
            >
              {submitting && <Spinner />}
              {submitting ? dict.common.loading : dict.common.submit}
            </button>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="btn-outline min-h-[46px] px-5 py-2 text-sm cursor-pointer"
            >
              {dict.common.cancel}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="card-surface p-10 text-center text-sm text-[#5b665f]">{dict.common.loading}</div>
      ) : loans.length === 0 ? (
        <div className="card-surface p-10 text-center text-sm text-[#5b665f]">
          {lang === "bn" ? "আপনার কোনো ঋণ বা আবেদন নেই।" : "You have no loans or requests."}
        </div>
      ) : (
        loans.map((loan) => {
          const remaining = Math.max(0, loan.total_payable - loan.total_paid);
          return (
            <div key={loan.id} className="card-surface p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-mono text-xs text-[#1b365d]">{loan.loan_code}</div>
                  {loan.status === "requested" ? (
                    <div className="text-sm font-semibold text-amber-700">
                      {lang === "bn" ? "অ্যাডমিন অনুমোদনের অপেক্ষায়" : "Waiting for Admin Approval"}
                    </div>
                  ) : (
                    <div className="text-sm text-[#5b665f]">
                      {lang === "bn" ? "শেষ তারিখ (১২ মাস):" : "12m Deadline:"} {formatDate(loan.due_date_12m, lang)}
                    </div>
                  )}
                </div>
                <StatusBadge
                  status={
                    loan.status === "requested"
                      ? "pending"
                      : loan.status === "overdue"
                      ? "rejected"
                      : loan.status
                  }
                />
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

              {loan.installments.length > 0 && (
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
              )}
            </div>
          );
        })
      )}
    </div>
  );
}

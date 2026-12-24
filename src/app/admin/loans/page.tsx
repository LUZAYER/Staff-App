"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Check, AlertTriangle, X } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { StatusBadge } from "@/components/StatusBadge";
import { Spinner } from "@/components/Spinner";
import { formatCurrency, formatDate, pickText } from "@/lib/utils";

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
  penalty_applied: boolean;
  penalty_amount: number;
  total_payable: number;
  total_paid: number;
  issued_date: string;
  due_date_12m: string;
  status: string;
  is_past_12m: boolean;
  member_name_bn: string;
  member_name_en: string;
  membership_id: string;
  installments: Installment[];
}

interface SimpleMember {
  id: number;
  membership_id: string;
  full_name_bn: string;
  full_name_en: string;
}

export default function AdminLoansPage() {
  const { lang, dict } = useLanguage();
  const [loans, setLoans] = useState<LoanRow[]>([]);
  const [members, setMembers] = useState<SimpleMember[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [memberId, setMemberId] = useState("");
  const [amount, setAmount] = useState("");
  const [issuedDate, setIssuedDate] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [lRes, mRes] = await Promise.all([
      fetch("/api/loans"),
      fetch("/api/members?status=active"),
    ]);
    const lData = await lRes.json();
    const mData = await mRes.json();
    setLoans(lData.items || []);
    setMembers(mData.items || []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const emiPreview = Number(amount) > 0 ? Math.round((Number(amount) / 10) * 100) / 100 : 0;

  const handleIssueLoan = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    setErr(null);
    try {
      const res = await fetch("/api/loans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          memberId: Number(memberId || members[0]?.id),
          principalAmount: Number(amount),
          issuedDate,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || dict.common.error);
      setMsg(
        lang === "bn"
          ? `ঋণ বিতরণ সম্পন্ন (${data.loanCode})! মাসিক কিস্তি: ৳${data.monthlyEmi}`
          : `Loan issued (${data.loanCode})! Monthly EMI: BDT ${data.monthlyEmi}`
      );
      setShowForm(false);
      setAmount("");
      setNotes("");
      await load();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : dict.common.error);
    } finally {
      setSaving(false);
    }
  };

  const handlePayInstallment = async (loanId: number, instId: number) => {
    setBusyId(`pay-${instId}`);
    setMsg(null);
    setErr(null);
    try {
      const res = await fetch(`/api/loans/${loanId}/pay`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ installmentId: instId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || dict.common.error);
      setMsg(
        data.isCompleted
          ? lang === "bn"
            ? "ঋণ সম্পূর্ণ পরিশোধ হয়েছে!"
            : "Loan is now fully repaid!"
          : lang === "bn"
          ? "কিস্তি পরিশোধিত এবং সংগৃহীত তহবিলে যোগ হয়েছে।"
          : "Installment marked paid and added back to collected funds."
      );
      await load();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : dict.common.error);
    } finally {
      setBusyId(null);
    }
  };

  const handleApplyPenalty = async (loanId: number) => {
    setBusyId(`pen-${loanId}`);
    setMsg(null);
    setErr(null);
    try {
      const res = await fetch(`/api/loans/${loanId}/penalty`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || dict.common.error);
      setMsg(
        lang === "bn"
          ? `১০% বৃদ্ধি (৳${data.penaltyAmount}) যুক্ত করা হয়েছে। পরিশোধ হলে তা মোট আয়ে যোগ হবে।`
          : `10% increase (BDT ${data.penaltyAmount}) applied. Profit goes to Total Income when paid.`
      );
      await load();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : dict.common.error);
    } finally {
      setBusyId(null);
    }
  };

  const handleLoanDecision = async (loanId: number, decision: "approve" | "reject") => {
    setBusyId(`dec-${loanId}`);
    setMsg(null);
    setErr(null);
    try {
      const res = await fetch(`/api/loans/${loanId}/decision`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || dict.common.error);
      setMsg(
        decision === "approve"
          ? lang === "bn"
            ? "ঋণের আবেদন অনুমোদিত ও ১০ মাসের কিস্তি তৈরি হয়েছে!"
            : "Loan request approved, issued, and 10 EMIs created!"
          : lang === "bn"
          ? "ঋণের আবেদন বাতিল করা হয়েছে।"
          : "Loan request rejected."
      );
      await load();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : dict.common.error);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-[#14271e]">
            {lang === "bn" ? "ঋণ ও কিস্তি (EMI)" : "Loans & EMI"}
          </h2>
          <p className="text-sm text-[#5b665f]">
            {lang === "bn"
              ? "১০ মাসের সহজ কিস্তি। ১২ মাসের মধ্যে পরিশোধ না করলে অবশিষ্ট টাকার ওপর ১০% বৃদ্ধি।"
              : "10-month EMI schedule. 10% increase applies if unpaid after 12 months."}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="btn-primary min-h-[46px] inline-flex items-center gap-2 px-5 py-2.5 text-sm cursor-pointer"
        >
          <Plus className="h-5 w-5" />
          {lang === "bn" ? "নতুন ঋণ দিন" : "Issue New Loan"}
        </button>
      </div>

      {msg && <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-sm font-medium text-emerald-800">{msg}</div>}
      {err && <div className="rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm font-medium text-red-800">{err}</div>}

      {showForm && (
        <form onSubmit={handleIssueLoan} className="card-surface p-6 space-y-4">
          <h3 className="text-base font-bold text-[#14271e]">
            {lang === "bn" ? "নতুন ঋণ প্রদান করুন" : "Issue Member Loan"}
          </h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-bold mb-1.5">{lang === "bn" ? "সদস্য *" : "Member *"}</label>
              <select
                required
                value={memberId || String(members[0]?.id || "")}
                onChange={(e) => setMemberId(e.target.value)}
                className="w-full min-h-[46px] rounded-xl border border-[#dfe4de] bg-white px-3 text-base"
              >
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {pickText(lang, m.full_name_bn, m.full_name_en)} ({m.membership_id})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-bold mb-1.5">{lang === "bn" ? "ঋণের পরিমাণ (৳) *" : "Loan Amount (BDT) *"}</label>
              <input
                type="number"
                required
                min="100"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="10000"
                className="w-full min-h-[46px] rounded-xl border border-[#dfe4de] px-3 text-base"
              />
              {emiPreview > 0 && (
                <div className="mt-1 text-xs font-semibold text-[#14452f]">
                  {lang === "bn"
                    ? `১০ মাসের মাসিক কিস্তি: ${formatCurrency(emiPreview, lang)} / মাস`
                    : `Monthly EMI (10 months): ${formatCurrency(emiPreview, lang)} / month`}
                </div>
              )}
            </div>
            <div>
              <label className="block text-sm font-bold mb-1.5">{lang === "bn" ? "তারিখ" : "Issued Date"}</label>
              <input
                type="date"
                required
                value={issuedDate}
                onChange={(e) => setIssuedDate(e.target.value)}
                className="w-full min-h-[46px] rounded-xl border border-[#dfe4de] px-3 text-base"
              />
            </div>
            <div>
              <label className="block text-sm font-bold mb-1.5">{lang === "bn" ? "মন্তব্য (ঐচ্ছিক)" : "Remarks (Optional)"}</label>
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full min-h-[46px] rounded-xl border border-[#dfe4de] px-3 text-base"
              />
            </div>
          </div>
          <div className="flex gap-3">
            <button type="submit" disabled={saving} className="btn-primary min-h-[46px] inline-flex items-center gap-2 px-6 py-2 text-sm disabled:opacity-60 cursor-pointer">
              {saving && <Spinner />}
              {saving ? dict.common.loading : dict.common.save}
            </button>
            <button type="button" onClick={() => setShowForm(false)} className="btn-outline min-h-[46px] px-5 py-2 text-sm cursor-pointer">
              {dict.common.cancel}
            </button>
          </div>
        </form>
      )}

      {/* Loans List */}
      <div className="space-y-5">
        {loans.length === 0 ? (
          <div className="card-surface p-10 text-center text-sm text-[#5b665f]">
            {dict.common.noData}
          </div>
        ) : (
          loans.map((loan) => {
            const remaining = Math.max(0, loan.total_payable - loan.total_paid);
            return (
              <div key={loan.id} className="card-surface p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="font-mono text-xs font-semibold text-[#1b365d]">{loan.loan_code}</div>
                    <h3 className="text-lg font-bold text-[#14271e]">
                      {pickText(lang, loan.member_name_bn, loan.member_name_en)} ({loan.membership_id})
                    </h3>
                    <div className="text-xs text-[#5b665f]">
                      {lang === "bn" ? "ঋণ গ্রহণ:" : "Issued:"} {formatDate(loan.issued_date, lang)} •{" "}
                      {lang === "bn" ? "১২ মাসের শেষ তারিখ:" : "12m Deadline:"} {formatDate(loan.due_date_12m, lang)}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge
                      status={
                        loan.status === "requested"
                          ? "pending"
                          : loan.status === "overdue"
                          ? "rejected"
                          : loan.status
                      }
                    />
                    {loan.status === "requested" && (
                      <>
                        <button
                          type="button"
                          disabled={busyId === `dec-${loan.id}`}
                          onClick={() => handleLoanDecision(loan.id, "approve")}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#14452f] px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50 cursor-pointer"
                        >
                          {busyId === `dec-${loan.id}` ? <Spinner className="h-3.5 w-3.5" /> : <Check className="h-3.5 w-3.5" />}
                          {lang === "bn" ? "অনুমোদন ও বিতরণ" : "Approve & Issue"}
                        </button>
                        <button
                          type="button"
                          disabled={busyId === `dec-${loan.id}`}
                          onClick={() => handleLoanDecision(loan.id, "reject")}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 disabled:opacity-50 cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                          {lang === "bn" ? "বাতিল" : "Reject"}
                        </button>
                      </>
                    )}
                    {!loan.penalty_applied && loan.status !== "completed" && loan.status !== "requested" && loan.status !== "rejected" && (
                      <button
                        type="button"
                        disabled={busyId === `pen-${loan.id}`}
                        onClick={() => handleApplyPenalty(loan.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 disabled:opacity-50 cursor-pointer"
                      >
                        {busyId === `pen-${loan.id}` ? <Spinner className="h-3.5 w-3.5" /> : <AlertTriangle className="h-3.5 w-3.5" />}
                        {lang === "bn" ? "১০% বৃদ্ধি প্রযোজ্য করুন" : "Apply 10% Penalty"}
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-sm">
                  <div className="rounded-lg bg-[#f7f8f6] p-3">
                    <div className="text-xs text-[#5b665f]">{lang === "bn" ? "মূল ঋণ" : "Principal"}</div>
                    <div className="font-bold text-base">{formatCurrency(loan.principal_amount, lang)}</div>
                  </div>
                  <div className="rounded-lg bg-[#f7f8f6] p-3">
                    <div className="text-xs text-[#5b665f]">{lang === "bn" ? "মাসিক কিস্তি" : "Monthly EMI"}</div>
                    <div className="font-bold text-base text-[#14452f]">{formatCurrency(loan.monthly_emi, lang)}</div>
                  </div>
                  <div className="rounded-lg bg-emerald-50 p-3">
                    <div className="text-xs text-emerald-800">{lang === "bn" ? "পরিশোধিত" : "Paid"}</div>
                    <div className="font-bold text-base text-emerald-900">{formatCurrency(loan.total_paid, lang)}</div>
                  </div>
                  <div className="rounded-lg bg-amber-50 p-3">
                    <div className="text-xs text-amber-800">{lang === "bn" ? "বাকি" : "Remaining"}</div>
                    <div className="font-bold text-base text-amber-900">{formatCurrency(remaining, lang)}</div>
                  </div>
                </div>

                {/* 10 Monthly Installments + Optional 10% Penalty */}
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                  {loan.installments.map((inst) => (
                    <div
                      key={inst.id}
                      className={`rounded-lg border p-3 text-xs ${
                        inst.status === "paid"
                          ? "border-emerald-200 bg-emerald-50/50"
                          : inst.is_penalty
                          ? "border-red-300 bg-red-50/50"
                          : "border-[#dfe4de] bg-white"
                      }`}
                    >
                      <div className="font-bold text-[#14271e]">
                        {inst.is_penalty
                          ? lang === "bn"
                            ? "১০% মুনাফা"
                            : "10% Penalty"
                          : `${lang === "bn" ? "কিস্তি" : "EMI"} #${inst.installment_no}`}
                      </div>
                      <div className="text-[11px] text-[#5b665f]">{inst.due_month}</div>
                      <div className="mt-1 font-bold text-sm">{formatCurrency(inst.amount, lang)}</div>
                      {inst.status === "paid" ? (
                        <div className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                          <Check className="h-3.5 w-3.5" />
                          {dict.member.paid}
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={busyId === `pay-${inst.id}`}
                          onClick={() => handlePayInstallment(loan.id, inst.id)}
                          className="mt-2 w-full inline-flex items-center justify-center gap-1 rounded-md bg-[#14452f] py-1.5 text-[11px] font-bold text-white disabled:opacity-50 cursor-pointer"
                        >
                          {busyId === `pay-${inst.id}` && <Spinner className="h-3 w-3" />}
                          {lang === "bn" ? "পরিশোধ" : "Mark Paid"}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

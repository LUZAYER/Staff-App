"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Banknote,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Paperclip,
  Plus,
  Smartphone,
  Wallet,
  X,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { StatusBadge } from "@/components/StatusBadge";
import { Spinner } from "@/components/Spinner";
import { formatCurrency, formatDate, pickText } from "@/lib/utils";
import { prepareAttachment } from "@/lib/attachment";

interface Installment {
  id: number;
  installment_no: number;
  due_month: string;
  amount: number;
  is_penalty: boolean;
  status: string;
  paid_at: string | null;
  payment_method?: string | null;
  paid_to_member_id?: number | null;
  paid_to_name?: string | null;
  payment_ref?: string | null;
  notes?: string | null;
  attachment_url?: string | null;
  attachment_name?: string | null;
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
  is_mine?: boolean;
  member_name_bn?: string;
  member_name_en?: string;
  membership_id?: string;
  photo_url?: string | null;
  installments: Installment[];
}

interface AdminOption {
  id: number;
  membership_id: string;
  full_name_bn: string;
  full_name_en: string;
  phone: string;
  role: string;
}

const PAYMENT_METHODS = [
  { key: "cash", bn: "নগদ (Cash)", en: "Cash", icon: Banknote },
  { key: "bkash", bn: "বিকাশ (bKash)", en: "bKash", icon: Smartphone },
  { key: "nagad", bn: "নগদ (Nagad)", en: "Nagad", icon: Wallet },
  { key: "rocket", bn: "রকেট (Rocket)", en: "Rocket", icon: Smartphone },
  { key: "bank", bn: "ব্যাংক ট্রান্সফার", en: "Bank Transfer", icon: Building2 },
  { key: "other", bn: "অন্যান্য", en: "Other", icon: CreditCard },
] as const;

function roleLabel(role: string, lang: "bn" | "en") {
  if (role === "super_admin") return lang === "bn" ? "সুপার এডমিন" : "Super Admin";
  if (role === "accountant") return lang === "bn" ? "কোষাধ্যক্ষ / হিসাবরক্ষক" : "Accountant";
  return lang === "bn" ? "এডমিন" : "Admin";
}

export default function MemberLoansPage() {
  const { lang, dict } = useLanguage();
  const [loans, setLoans] = useState<LoanRow[]>([]);
  const [admins, setAdmins] = useState<AdminOption[]>([]);
  const [scope, setScope] = useState<"all" | "mine">("all");
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [amount, setAmount] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  // EMI submission state
  const [activeInst, setActiveInst] = useState<{ loanId: number; loanCode: string; inst: Installment } | null>(null);
  const [emiMethod, setEmiMethod] = useState("");
  const [emiPaidTo, setEmiPaidTo] = useState("");
  const [emiRef, setEmiRef] = useState("");
  const [emiNotes, setEmiNotes] = useState("");
  const [emiAttachmentUrl, setEmiAttachmentUrl] = useState<string | null>(null);
  const [emiAttachmentName, setEmiAttachmentName] = useState<string | null>(null);
  const [emiAttaching, setEmiAttaching] = useState(false);
  const [emiSubmitting, setEmiSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/loans", { cache: "no-store" });
      const data = await res.json();
      setLoans(data.items || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    fetch("/api/finance/contributions/admins", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => setAdmins(data.items || []))
      .catch(() => {});
  }, [load]);

  const emiPreview = Number(amount) > 0 ? Math.round((Number(amount) / 10) * 100) / 100 : 0;

  const openEmiForm = (loan: LoanRow, inst: Installment) => {
    setActiveInst({ loanId: loan.id, loanCode: loan.loan_code, inst });
    setEmiMethod(inst.payment_method || "");
    setEmiPaidTo(inst.paid_to_member_id ? String(inst.paid_to_member_id) : "");
    setEmiRef(inst.payment_ref || "");
    setEmiNotes(inst.notes || "");
    setEmiAttachmentUrl(inst.attachment_url || null);
    setEmiAttachmentName(inst.attachment_name || null);
    setMsg(null);
    setErr(null);
  };

  const closeEmiForm = () => {
    setActiveInst(null);
    setEmiMethod("");
    setEmiPaidTo("");
    setEmiRef("");
    setEmiNotes("");
    setEmiAttachmentUrl(null);
    setEmiAttachmentName(null);
  };

  const handleEmiFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setEmiAttaching(true);
    setErr(null);
    try {
      const prepared = await prepareAttachment(file);
      setEmiAttachmentUrl(prepared.url);
      setEmiAttachmentName(prepared.name);
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Could not attach file.");
    } finally {
      setEmiAttaching(false);
      e.target.value = "";
    }
  };

  const handleSubmitEmi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeInst) return;
    if (!emiMethod) {
      setErr(lang === "bn" ? "পরিশোধের মাধ্যম নির্বাচন করুন।" : "Please select a payment method.");
      return;
    }
    if (!emiPaidTo) {
      setErr(lang === "bn" ? "যাকে পরিশোধ করেছেন তাকে নির্বাচন করুন।" : "Please select the admin you paid to.");
      return;
    }

    setEmiSubmitting(true);
    setMsg(null);
    setErr(null);
    try {
      const res = await fetch(`/api/loans/installments/${activeInst.inst.id}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paymentMethod: emiMethod,
          paidToMemberId: Number(emiPaidTo),
          paymentRef: emiRef.trim() || null,
          notes: emiNotes.trim() || null,
          attachmentUrl: emiAttachmentUrl,
          attachmentName: emiAttachmentName,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || dict.common.error);

      setMsg(
        lang === "bn"
          ? `${activeInst.loanCode}-এর কিস্তি পরিশোধের তথ্য সফলভাবে জমা হয়েছে! এডমিন নিশ্চিত করলে এটি পরিশোধিত দেখাবে।`
          : `EMI payment for ${activeInst.loanCode} submitted! It will be marked Paid once an admin confirms.`
      );
      closeEmiForm();
      await load();
    } catch (error) {
      setErr(error instanceof Error ? error.message : dict.common.error);
    } finally {
      setEmiSubmitting(false);
    }
  };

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

  const visibleLoans = scope === "mine" ? loans.filter((l) => l.is_mine) : loans;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-[#14271e]">
            {lang === "bn" ? "ঋণ ও কিস্তি (EMI)" : "Loans & EMI"}
          </h2>
          <p className="text-sm text-[#5b665f]">
            {lang === "bn"
              ? "নতুন ঋণের আবেদন করুন বা যেকোনো সময় আপনার কিস্তি জমা দিন। ১০ মাসের কিস্তি; ১২ মাসের পর ১০% বৃদ্ধি প্রযোজ্য।"
              : "Request a loan or submit any EMI at any time. 10 monthly EMIs; 10% increase applies after 12 months."}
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

      {msg && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-sm font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{msg}</span>
        </div>
      )}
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

      {/* Scope Filter: All Loans vs My Loans */}
      <div className="inline-flex rounded-lg border border-[#dfe4de] bg-white p-1">
        <button
          type="button"
          onClick={() => setScope("all")}
          className={`rounded-md px-4 py-1.5 text-xs font-semibold cursor-pointer ${
            scope === "all" ? "bg-[#14452f] text-white" : "text-[#37423c]"
          }`}
        >
          {lang === "bn" ? `সবার ঋণ ও আবেদন (${loans.length})` : `All Loans & Requests (${loans.length})`}
        </button>
        <button
          type="button"
          onClick={() => setScope("mine")}
          className={`rounded-md px-4 py-1.5 text-xs font-semibold cursor-pointer ${
            scope === "mine" ? "bg-[#14452f] text-white" : "text-[#37423c]"
          }`}
        >
          {lang === "bn"
            ? `আমার ঋণ (${loans.filter((l) => l.is_mine).length})`
            : `My Loans (${loans.filter((l) => l.is_mine).length})`}
        </button>
      </div>

      {loading ? (
        <div className="card-surface p-10 text-center text-sm text-[#5b665f]">{dict.common.loading}</div>
      ) : visibleLoans.length === 0 ? (
        <div className="card-surface p-10 text-center text-sm text-[#5b665f]">
          {scope === "mine"
            ? lang === "bn"
              ? "আপনার কোনো ঋণ বা আবেদন নেই।"
              : "You have no loans or requests."
            : lang === "bn"
            ? "এখনো কোনো ঋণ বা আবেদন নেই।"
            : "No loans or requests yet."}
        </div>
      ) : (
        visibleLoans.map((loan) => {
          const remaining = Math.max(0, loan.total_payable - loan.total_paid);
          const displayName = pickText(lang, loan.member_name_bn || "", loan.member_name_en || "");
          const isEmiFormForThisLoan = activeInst?.loanId === loan.id;
          return (
            <div key={loan.id} className="card-surface p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  {loan.photo_url ? (
                    <img
                      src={loan.photo_url}
                      alt=""
                      className="h-10 w-10 rounded-full object-cover border border-[#dfe4de] shrink-0"
                    />
                  ) : (
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#eaf2ed] text-sm font-bold text-[#14452f] shrink-0">
                      {(loan.member_name_en || loan.member_name_bn || "S").slice(0, 1).toUpperCase()}
                    </div>
                  )}
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-sm text-[#14271e]">
                        {displayName || loan.loan_code}
                      </span>
                      {loan.membership_id && (
                        <span className="font-mono text-[11px] text-[#5b665f]">{loan.membership_id}</span>
                      )}
                      {loan.is_mine && (
                        <span className="rounded-full bg-[#eaf2ed] px-2 py-0.5 text-[10px] font-bold text-[#14452f]">
                          {lang === "bn" ? "আমার" : "Mine"}
                        </span>
                      )}
                    </div>
                    <div className="font-mono text-[11px] text-[#1b365d]">{loan.loan_code}</div>
                    {loan.status === "requested" ? (
                      <div className="text-xs font-semibold text-amber-700">
                        {lang === "bn" ? "অ্যাডমিন অনুমোদনের অপেক্ষায়" : "Waiting for Admin Approval"}
                      </div>
                    ) : (
                      <div className="text-xs text-[#5b665f]">
                        {lang === "bn" ? "শেষ তারিখ (১২ মাস):" : "12m Deadline:"} {formatDate(loan.due_date_12m, lang)}
                      </div>
                    )}
                  </div>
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

              {/* EMI Submission Form (same inputs as Monthly Deposit) */}
              {isEmiFormForThisLoan && activeInst && (
                <form
                  onSubmit={handleSubmitEmi}
                  className="rounded-lg border border-[#cde0d4] bg-[#eaf2ed]/40 p-4 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#14452f] px-3 py-1 text-xs font-semibold text-white">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {activeInst.inst.is_penalty
                          ? lang === "bn"
                            ? "১০% বৃদ্ধি পরিশোধ"
                            : "Pay 10% Penalty"
                          : lang === "bn"
                          ? `কিস্তি #${activeInst.inst.installment_no} পরিশোধ`
                          : `Submit EMI #${activeInst.inst.installment_no}`}
                      </span>
                      <span className="text-sm font-bold text-[#14271e]">
                        {activeInst.inst.due_month} — {formatCurrency(activeInst.inst.amount, lang)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={closeEmiForm}
                      className="btn-outline inline-flex items-center gap-1 px-2.5 py-1 text-xs cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                      {dict.common.cancel}
                    </button>
                  </div>

                  {/* Payment Method Selector */}
                  <div className="space-y-2">
                    <label className="block text-sm font-semibold text-[#14271e]">
                      {lang === "bn" ? "পরিশোধের মাধ্যম নির্বাচন করুন *" : "Select Payment Method *"}
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      {PAYMENT_METHODS.map((m) => {
                        const Icon = m.icon;
                        const isSelected = emiMethod === m.key;
                        return (
                          <button
                            key={m.key}
                            type="button"
                            onClick={() => {
                              setEmiMethod(m.key);
                              setErr(null);
                            }}
                            className={`flex items-center gap-2 rounded-lg border px-3.5 py-3 text-left text-sm font-semibold cursor-pointer ${
                              isSelected
                                ? "border-[#14452f] bg-[#14452f] text-white shadow-sm"
                                : "border-[#dfe4de] bg-white text-[#14271e] hover:border-[#14452f]"
                            }`}
                          >
                            <Icon className="h-4 w-4 shrink-0" />
                            <span className="truncate">{lang === "bn" ? m.bn : m.en}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {emiMethod && (
                    <div className="space-y-3 pt-1">
                      <div>
                        <label className="block text-sm font-semibold text-[#14271e] mb-1.5">
                          {lang === "bn"
                            ? "যাকে পরিশোধ করেছেন (Paid To — এডমিন) *"
                            : "Paid To (Select Admin) *"}
                        </label>
                        <select
                          required
                          value={emiPaidTo}
                          onChange={(e) => setEmiPaidTo(e.target.value)}
                          className="w-full rounded-lg border border-[#dfe4de] bg-white px-3.5 py-3 text-sm font-medium focus:border-[#14452f] focus:outline-none"
                        >
                          <option value="">
                            {lang === "bn" ? "-- এডমিন নির্বাচন করুন --" : "-- Select Admin --"}
                          </option>
                          {admins.map((a) => (
                            <option key={a.id} value={a.id}>
                              {pickText(lang, a.full_name_bn, a.full_name_en)} — {roleLabel(a.role, lang)} ({a.phone})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label className="block text-xs font-semibold text-[#14271e] mb-1">
                            {lang === "bn"
                              ? "ট্রানজেকশন আইডি / রেফারেন্স (ঐচ্ছিক)"
                              : "Transaction ID / Reference (Optional)"}
                          </label>
                          <input
                            type="text"
                            value={emiRef}
                            onChange={(e) => setEmiRef(e.target.value)}
                            placeholder={lang === "bn" ? "যেমন: TRX8A9B2C" : "e.g. TRX8A9B2C"}
                            className="w-full rounded-lg border border-[#dfe4de] bg-white px-3.5 py-2.5 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#14271e] mb-1">
                            {lang === "bn" ? "মন্তব্য (ঐচ্ছিক)" : "Remarks (Optional)"}
                          </label>
                          <input
                            type="text"
                            value={emiNotes}
                            onChange={(e) => setEmiNotes(e.target.value)}
                            placeholder={lang === "bn" ? "কোনো নোট থাকলে লিখুন" : "Any additional note"}
                            className="w-full rounded-lg border border-[#dfe4de] bg-white px-3.5 py-2.5 text-sm"
                          />
                        </div>
                      </div>

                      {/* Attachment: image or PDF/document */}
                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-[#14271e]">
                          {lang === "bn"
                            ? "ছবি বা ডকুমেন্ট সংযুক্ত করুন (ঐচ্ছিক)"
                            : "Attach Image or Document (Optional)"}
                        </label>
                        <div className="flex flex-wrap items-center gap-2.5">
                          <label className="btn-outline inline-flex items-center gap-2 px-3.5 py-2.5 text-xs font-semibold cursor-pointer">
                            {emiAttaching ? <Spinner className="h-3.5 w-3.5" /> : <Paperclip className="h-3.5 w-3.5" />}
                            {emiAttaching
                              ? dict.common.loading
                              : lang === "bn"
                              ? "রসিদ / স্ক্রিনশট যোগ করুন"
                              : "Choose Image / PDF"}
                            <input
                              type="file"
                              accept="image/*,application/pdf,.doc,.docx"
                              onChange={handleEmiFileChange}
                              className="sr-only"
                            />
                          </label>
                          {emiAttachmentUrl && (
                            <div className="inline-flex items-center gap-2 rounded-lg border border-[#dfe4de] bg-white px-2.5 py-1.5 text-xs">
                              {emiAttachmentUrl.startsWith("data:image/") && (
                                <img
                                  src={emiAttachmentUrl}
                                  alt=""
                                  className="h-8 w-8 rounded object-cover border border-[#dfe4de]"
                                />
                              )}
                              <span className="max-w-[160px] truncate font-medium text-[#14271e]">
                                {emiAttachmentName || (lang === "bn" ? "সংযুক্ত ফাইল" : "Attached file")}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setEmiAttachmentUrl(null);
                                  setEmiAttachmentName(null);
                                }}
                                className="text-red-600 hover:text-red-800 cursor-pointer"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 pt-1">
                        <button
                          type="submit"
                          disabled={emiSubmitting || !emiPaidTo}
                          className="btn-primary inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold disabled:opacity-60 cursor-pointer"
                        >
                          {emiSubmitting ? <Spinner className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
                          {emiSubmitting
                            ? dict.common.loading
                            : lang === "bn"
                            ? "কিস্তি পরিশোধের তথ্য জমা দিন"
                            : "Submit EMI Payment"}
                        </button>
                        <button
                          type="button"
                          onClick={closeEmiForm}
                          className="btn-outline px-4 py-3 text-sm cursor-pointer"
                        >
                          {dict.common.cancel}
                        </button>
                      </div>
                    </div>
                  )}
                </form>
              )}

              {loan.installments.length > 0 && (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                  {loan.installments.map((inst) => (
                    <div
                      key={inst.id}
                      className={`rounded-lg border p-3 text-xs flex flex-col justify-between gap-1.5 ${
                        inst.status === "paid"
                          ? "border-emerald-200 bg-emerald-50/50"
                          : inst.status === "submitted"
                          ? "border-amber-300 bg-amber-50/60"
                          : "border-[#dfe4de]"
                      }`}
                    >
                      <div>
                        <div className="font-bold">
                          {inst.is_penalty
                            ? lang === "bn" ? "১০% বৃদ্ধি" : "10% Penalty"
                            : `${lang === "bn" ? "কিস্তি" : "EMI"} #${inst.installment_no}`}
                        </div>
                        <div className="text-[11px] text-[#5b665f]">{inst.due_month}</div>
                        <div className="mt-1 font-bold text-sm">{formatCurrency(inst.amount, lang)}</div>
                        {inst.payment_method && (
                          <div className="mt-0.5 text-[10px] font-semibold uppercase text-[#1b365d]">
                            {inst.payment_method}
                          </div>
                        )}
                      </div>

                      {inst.status === "paid" ? (
                        <div className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                          <Check className="h-3 w-3" /> {dict.member.paid}
                        </div>
                      ) : inst.status === "submitted" ? (
                        <div className="space-y-1">
                          <div className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-800">
                            <Clock className="h-3 w-3" />
                            {lang === "bn" ? "অপেক্ষায়" : "Submitted"}
                          </div>
                          {loan.is_mine && (
                            <button
                              type="button"
                              onClick={() => openEmiForm(loan, inst)}
                              className="w-full rounded border border-[#14452f] bg-white py-1 text-[10px] font-bold text-[#14452f] cursor-pointer"
                            >
                              {lang === "bn" ? "পরিবর্তন" : "Update"}
                            </button>
                          )}
                        </div>
                      ) : loan.is_mine ? (
                        <button
                          type="button"
                          onClick={() => openEmiForm(loan, inst)}
                          className="w-full rounded-md bg-[#14452f] py-1.5 text-[11px] font-bold text-white cursor-pointer"
                        >
                          {lang === "bn" ? "পরিশোধ করুন" : "Pay EMI"}
                        </button>
                      ) : (
                        <span className="text-[10px] text-[#5b665f]">
                          {lang === "bn" ? "বকেয়া" : "Pending"}
                        </span>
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

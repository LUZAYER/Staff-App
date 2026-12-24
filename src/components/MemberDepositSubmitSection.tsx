"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Banknote,
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  Paperclip,
  Smartphone,
  Wallet,
  X,
} from "lucide-react";
import { useLanguage } from "./LanguageProvider";
import { StatusBadge } from "./StatusBadge";
import { Spinner } from "./Spinner";
import { formatCurrency, formatDate, pickText } from "@/lib/utils";
import { prepareAttachment } from "@/lib/attachment";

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

interface AdminOption {
  id: number;
  membership_id: string;
  full_name_bn: string;
  full_name_en: string;
  phone: string;
  designation_bn: string | null;
  designation_en: string | null;
  photo_url: string | null;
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

function methodLabel(method: string | null, lang: "bn" | "en") {
  if (!method) return "";
  const found = PAYMENT_METHODS.find((m) => m.key === method);
  if (found) return lang === "bn" ? found.bn : found.en;
  return method;
}

function roleLabel(role: string, lang: "bn" | "en") {
  if (role === "super_admin") return lang === "bn" ? "সুপার এডমিন" : "Super Admin";
  if (role === "accountant") return lang === "bn" ? "কোষাধ্যক্ষ / হিসাবরক্ষক" : "Accountant";
  return lang === "bn" ? "এডমিন" : "Admin";
}

export function MemberDepositSubmitSection({
  initialContributions,
}: {
  initialContributions: MemberContributionRow[];
}) {
  const { lang, dict } = useLanguage();
  const router = useRouter();
  const [contributions, setContributions] = useState<MemberContributionRow[]>(initialContributions);
  const [admins, setAdmins] = useState<AdminOption[]>([]);
  const [loadingAdmins, setLoadingAdmins] = useState(false);

  const [activeId, setActiveId] = useState<number | null>(null);
  const [selectedMethod, setSelectedMethod] = useState<string>("");
  const [paidToMemberId, setPaidToMemberId] = useState<string>("");
  const [paymentRef, setPaymentRef] = useState("");
  const [notes, setNotes] = useState("");
  const [attachmentUrl, setAttachmentUrl] = useState<string | null>(null);
  const [attachmentName, setAttachmentName] = useState<string | null>(null);
  const [attaching, setAttaching] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    setContributions(initialContributions);
  }, [initialContributions]);

  useEffect(() => {
    let cancelled = false;
    setLoadingAdmins(true);
    fetch("/api/finance/contributions/admins")
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled) {
          setAdmins(data.items || []);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingAdmins(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const openForm = (row: MemberContributionRow) => {
    setActiveId(row.id);
    setSelectedMethod(row.payment_method || "");
    setPaidToMemberId(row.paid_to_member_id ? String(row.paid_to_member_id) : "");
    setPaymentRef(row.payment_ref || "");
    setNotes(row.notes || "");
    setAttachmentUrl(row.attachment_url || null);
    setAttachmentName(row.attachment_name || null);
    setMsg(null);
    setErr(null);
  };

  const closeForm = () => {
    setActiveId(null);
    setSelectedMethod("");
    setPaidToMemberId("");
    setPaymentRef("");
    setNotes("");
    setAttachmentUrl(null);
    setAttachmentName(null);
    setErr(null);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAttaching(true);
    setErr(null);
    try {
      const prepared = await prepareAttachment(file);
      setAttachmentUrl(prepared.url);
      setAttachmentName(prepared.name);
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Could not attach file.");
    } finally {
      setAttaching(false);
      e.target.value = "";
    }
  };

  const handleSubmit = async (e: React.FormEvent, row: MemberContributionRow) => {
    e.preventDefault();
    if (!selectedMethod) {
      setErr(
        lang === "bn"
          ? "অনুগ্রহ করে পরিশোধের মাধ্যম নির্বাচন করুন।"
          : "Please select a payment method."
      );
      return;
    }
    if (!paidToMemberId) {
      setErr(
        lang === "bn"
          ? "অনুগ্রহ করে যে এডমিনকে পরিশোধ করেছেন তাকে নির্বাচন করুন।"
          : "Please select the admin you paid to."
      );
      return;
    }

    setSubmitting(true);
    setMsg(null);
    setErr(null);
    try {
      const res = await fetch("/api/finance/contributions/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contributionId: row.id,
          paymentMethod: selectedMethod,
          paidToMemberId: Number(paidToMemberId),
          paymentRef: paymentRef.trim() || null,
          notes: notes.trim() || null,
          attachmentUrl,
          attachmentName,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || dict.common.error);

      setContributions((prev) =>
        prev.map((c) =>
          c.id === row.id
            ? {
                ...c,
                status: "submitted",
                payment_method: data.paymentMethod,
                paid_to_member_id: data.paidToMemberId,
                paid_to_name: data.paidToName,
                payment_ref: data.paymentRef,
                attachment_url: data.attachmentUrl ?? null,
                attachment_name: data.attachmentName ?? null,
                notes: notes.trim() || null,
                submitted_at: data.submittedAt,
              }
            : c
        )
      );

      setMsg(
        lang === "bn"
          ? `${row.period_month} মাসের চাঁদা পরিশোধের তথ্য সফলভাবে জমা হয়েছে! এডমিন নিশ্চিত করলে এটি পরিশোধিত দেখাবে।`
          : `Payment details for ${row.period_month} submitted successfully! It will be marked Paid once an admin confirms.`
      );
      closeForm();
      router.refresh();
    } catch (error) {
      setErr(error instanceof Error ? error.message : dict.common.error);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="card-surface overflow-hidden">
      <div className="border-b border-[#dfe4de] px-5 py-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base sm:text-lg font-bold text-[#14271e]">
          {dict.member.myContributions}
        </h2>
        <span className="text-xs text-[#5b665f]">
          {lang === "bn"
            ? "বকেয়া মাসের পাশে 'পরিশোধিত' বাটনে ক্লিক করে জমা দিন"
            : "Click 'Paid' on a due month to submit your payment"}
        </span>
      </div>

      {msg && (
        <div className="mx-5 mt-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{msg}</span>
        </div>
      )}
      {err && activeId === null && (
        <div className="mx-5 mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
          {err}
        </div>
      )}

      {contributions.length === 0 ? (
        <div className="px-5 py-10 text-center text-sm text-[#5b665f]">
          {dict.common.noData}
        </div>
      ) : (
        <div className="divide-y divide-[#eef1ed]">
          {contributions.map((c) => {
            const isOpen = activeId === c.id;
            const canSubmit = c.status === "pending" || c.status === "submitted";

            return (
              <div key={c.id} className="p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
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
                      {c.status === "submitted" && (
                        <span className="inline-flex items-center gap-1 text-amber-700 font-medium">
                          <Clock className="h-3.5 w-3.5" />
                          {lang === "bn" ? "এডমিন নিশ্চিতকরণের অপেক্ষায়" : "Awaiting admin confirmation"}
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

                  {canSubmit && !isOpen && (
                    <button
                      type="button"
                      onClick={() => openForm(c)}
                      className="btn-primary inline-flex items-center gap-2 px-4 py-2.5 text-sm cursor-pointer"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      {c.status === "submitted"
                        ? lang === "bn"
                          ? "তথ্য পরিবর্তন করুন"
                          : "Update Payment"
                        : lang === "bn"
                        ? "পরিশোধিত (জমা দিন)"
                        : "Mark Paid & Submit"}
                    </button>
                  )}

                  {isOpen && (
                    <button
                      type="button"
                      onClick={closeForm}
                      className="btn-outline inline-flex items-center gap-1.5 px-3 py-2 text-xs cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                      {dict.common.cancel}
                    </button>
                  )}
                </div>

                {isOpen && (
                  <form
                    onSubmit={(e) => handleSubmit(e, c)}
                    className="rounded-lg border border-[#cde0d4] bg-[#eaf2ed]/40 p-4 space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#14452f] px-3 py-1 text-xs font-semibold text-white">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {lang === "bn" ? "পরিশোধিত হিসেবে জমা" : "Status: Paid"}
                        </span>
                        <span className="text-sm font-bold text-[#14271e]">
                          {c.period_month} — {formatCurrency(Number(c.amount), lang)}
                        </span>
                      </div>
                    </div>

                    {err && (
                      <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
                        {err}
                      </div>
                    )}

                    {/* Payment Method Selector */}
                    <div className="space-y-2">
                      <label className="block text-sm font-semibold text-[#14271e]">
                        {lang === "bn"
                          ? "পরিশোধের মাধ্যম নির্বাচন করুন *"
                          : "Select Payment Method *"}
                      </label>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                        {PAYMENT_METHODS.map((m) => {
                          const Icon = m.icon;
                          const isSelected = selectedMethod === m.key;
                          return (
                            <button
                              key={m.key}
                              type="button"
                              onClick={() => {
                                setSelectedMethod(m.key);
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

                    {/* Paid To input — appears immediately when any payment method is clicked */}
                    {selectedMethod && (
                      <div className="space-y-3 pt-1">
                        <div>
                          <label className="block text-sm font-semibold text-[#14271e] mb-1.5">
                            {lang === "bn"
                              ? "যাকে পরিশোধ করেছেন (Paid To — এডমিন) *"
                              : "Paid To (Select Admin) *"}
                          </label>
                          <select
                            required
                            value={paidToMemberId}
                            onChange={(e) => setPaidToMemberId(e.target.value)}
                            className="w-full rounded-lg border border-[#dfe4de] bg-white px-3.5 py-3 text-sm font-medium focus:border-[#14452f] focus:outline-none"
                          >
                            <option value="">
                              {loadingAdmins
                                ? lang === "bn"
                                  ? "এডমিন তালিকা লোড হচ্ছে..."
                                  : "Loading admins..."
                                : lang === "bn"
                                ? "-- এডমিন নির্বাচন করুন --"
                                : "-- Select Admin --"}
                            </option>
                            {admins.map((a) => (
                              <option key={a.id} value={a.id}>
                                {pickText(lang, a.full_name_bn, a.full_name_en)} — {roleLabel(a.role, lang)} ({a.phone})
                              </option>
                            ))}
                          </select>
                          {!loadingAdmins && admins.length === 0 && (
                            <p className="mt-1 text-xs text-amber-700">
                              {lang === "bn"
                                ? "কোনো এডমিন সদস্য পাওয়া যায়নি।"
                                : "No admin members found."}
                            </p>
                          )}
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
                              value={paymentRef}
                              onChange={(e) => setPaymentRef(e.target.value)}
                              placeholder={
                                selectedMethod === "bkash" || selectedMethod === "nagad" || selectedMethod === "rocket"
                                  ? lang === "bn"
                                    ? "যেমন: TRX8A9B2C"
                                    : "e.g. TRX8A9B2C"
                                  : selectedMethod === "bank"
                                  ? lang === "bn"
                                    ? "যেমন: ব্যাংক রেফ / স্লিপ নং"
                                    : "e.g. Bank slip / ref no"
                                  : lang === "bn"
                                  ? "রসিদ / রেফারেন্স"
                                  : "Receipt / reference"
                              }
                              className="w-full rounded-lg border border-[#dfe4de] bg-white px-3.5 py-2.5 text-sm"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-[#14271e] mb-1">
                              {lang === "bn" ? "মন্তব্য (ঐচ্ছিক)" : "Remarks (Optional)"}
                            </label>
                            <input
                              type="text"
                              value={notes}
                              onChange={(e) => setNotes(e.target.value)}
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
                              {attaching ? <Spinner className="h-3.5 w-3.5" /> : <Paperclip className="h-3.5 w-3.5" />}
                              {attaching
                                ? dict.common.loading
                                : lang === "bn"
                                ? "রসিদ / স্ক্রিনশট যোগ করুন"
                                : "Choose Image / PDF"}
                              <input
                                type="file"
                                accept="image/*,application/pdf,.doc,.docx"
                                onChange={handleFileChange}
                                className="sr-only"
                              />
                            </label>
                            {attachmentUrl && (
                              <div className="inline-flex items-center gap-2 rounded-lg border border-[#dfe4de] bg-white px-2.5 py-1.5 text-xs">
                                {attachmentUrl.startsWith("data:image/") && (
                                  <img
                                    src={attachmentUrl}
                                    alt=""
                                    className="h-8 w-8 rounded object-cover border border-[#dfe4de]"
                                  />
                                )}
                                <span className="max-w-[160px] truncate font-medium text-[#14271e]">
                                  {attachmentName || (lang === "bn" ? "সংযুক্ত ফাইল" : "Attached file")}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAttachmentUrl(null);
                                    setAttachmentName(null);
                                  }}
                                  className="text-red-600 hover:text-red-800 cursor-pointer"
                                  aria-label="Remove attachment"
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
                            disabled={submitting || !paidToMemberId}
                            className="btn-primary inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold disabled:opacity-60 cursor-pointer"
                          >
                            {submitting ? (
                              <Spinner className="h-4 w-4" />
                            ) : (
                              <CheckCircle2 className="h-4 w-4" />
                            )}
                            {submitting
                              ? dict.common.loading
                              : lang === "bn"
                              ? "পরিশোধের তথ্য জমা দিন"
                              : "Submit Paid Deposit"}
                          </button>
                          <button
                            type="button"
                            onClick={closeForm}
                            className="btn-outline px-4 py-3 text-sm cursor-pointer"
                          >
                            {dict.common.cancel}
                          </button>
                        </div>
                      </div>
                    )}
                  </form>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

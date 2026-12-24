"use client";

import { useState, useEffect, useCallback } from "react";
import { Check, Download, Plus, RotateCcw, Printer, CalendarPlus } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { StatusBadge } from "@/components/StatusBadge";
import { Spinner } from "@/components/Spinner";
import { formatCurrency, formatDate, pickText } from "@/lib/utils";

interface TxRow {
  id: number;
  ref_id: string;
  receipt_no: string;
  entry_no: string;
  tx_date: string;
  tx_type: "income" | "expense";
  category_name_bn: string;
  category_name_en: string;
  account_name_bn: string;
  account_name_en: string;
  payment_method: string;
  amount: number;
  status: string;
  description: string;
}

interface DepositRow {
  id: number;
  member_id: number;
  period_month: string;
  amount: number;
  status: "pending" | "submitted" | "paid" | "waived";
  paid_at: string | null;
  submitted_at?: string | null;
  payment_method?: string | null;
  paid_to_name?: string | null;
  payment_ref?: string | null;
  attachment_url?: string | null;
  attachment_name?: string | null;
  notes: string | null;
  membership_id: string;
  full_name_bn: string;
  full_name_en: string;
  phone: string;
  photo_url: string | null;
}

interface TxCat {
  id: number;
  tx_type: string;
  name_bn: string;
  name_en: string;
}

interface PayAcc {
  id: number;
  code: string;
  name_bn: string;
  name_en: string;
}

const YEARS = Array.from({ length: 10 }, (_, i) => String(2026 + i));
const MONTHS = [
  { value: "01", en: "January", bn: "জানুয়ারি" },
  { value: "02", en: "February", bn: "ফেব্রুয়ারি" },
  { value: "03", en: "March", bn: "মার্চ" },
  { value: "04", en: "April", bn: "এপ্রিল" },
  { value: "05", en: "May", bn: "মে" },
  { value: "06", en: "June", bn: "জুন" },
  { value: "07", en: "July", bn: "জুলাই" },
  { value: "08", en: "August", bn: "আগস্ট" },
  { value: "09", en: "September", bn: "সেপ্টেম্বর" },
  { value: "10", en: "October", bn: "অক্টোবর" },
  { value: "11", en: "November", bn: "নভেম্বর" },
  { value: "12", en: "December", bn: "ডিসেম্বর" },
];

export default function AdminFinancePage() {
  const { lang, dict } = useLanguage();
  const [tab, setTab] = useState<"deposits" | "ledger">("deposits");
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  // Deposits state
  const currentYear = String(Math.max(2026, Math.min(2035, new Date().getFullYear())));
  const currentMonthNum = String(new Date().getMonth() + 1).padStart(2, "0");
  const [selectedMonth, setSelectedMonth] = useState<string>("");
  const [months, setMonths] = useState<string[]>([]);
  const [deposits, setDeposits] = useState<DepositRow[]>([]);
  const [depSummary, setDepSummary] = useState({
    totalExpected: 0,
    totalCollected: 0,
    totalDue: 0,
    paidCount: 0,
    pendingCount: 0,
    submittedCount: 0,
  });
  const [showNewMonth, setShowNewMonth] = useState(false);
  const [newMonthForm, setNewMonthForm] = useState({
    year: currentYear,
    month: currentMonthNum,
    amount: "1000",
    notes: "",
  });
  const [defaultDepositAmount, setDefaultDepositAmount] = useState(1000);
  const [creatingMonth, setCreatingMonth] = useState(false);
  const [busyDepositId, setBusyDepositId] = useState<number | null>(null);

  // Ledger state
  const [summary, setSummary] = useState({
    totalIncome: 0,
    totalExpense: 0,
    availableBalance: 0,
    outstandingDues: 0,
  });
  const [txs, setTxs] = useState<TxRow[]>([]);
  const [categories, setCategories] = useState<TxCat[]>([]);
  const [paymentAccounts, setPaymentAccounts] = useState<PayAcc[]>([]);
  const [filterType, setFilterType] = useState("all");
  const [showTxForm, setShowTxForm] = useState(false);
  const [savingTx, setSavingTx] = useState(false);
  const [busyTxId, setBusyTxId] = useState<number | null>(null);
  const [txForm, setTxForm] = useState({
    txDate: new Date().toISOString().slice(0, 10),
    txType: "income" as "income" | "expense",
    categoryId: "",
    paymentAccountId: "",
    paymentMethod: "cash",
    amount: "",
    description: "",
  });

  const loadDeposits = useCallback(async (monthOverride?: string) => {
    const m = monthOverride !== undefined ? monthOverride : selectedMonth;
    const qs = m ? `?month=${encodeURIComponent(m)}` : "";
    const res = await fetch(`/api/finance/contributions${qs}`, { cache: "no-store" });
    const data = await res.json();
    setDeposits(data.items || []);
    setMonths(data.months || []);
    if (data.summary) setDepSummary(data.summary);
    if (data.defaultAmount) {
      const def = Number(data.defaultAmount);
      setDefaultDepositAmount(def);
      setNewMonthForm((f) => ({ ...f, amount: String(def) }));
    }
    if (!m && data.months?.length && monthOverride === undefined) {
      setSelectedMonth(data.months[0]);
    }
  }, [selectedMonth]);

  const loadLedger = useCallback(async () => {
    const [sRes, tRes] = await Promise.all([
      fetch("/api/finance/summary"),
      fetch(`/api/finance/transactions?type=${filterType}`),
    ]);
    const sData = await sRes.json();
    const tData = await tRes.json();
    if (sData.summary) setSummary(sData.summary);
    setCategories(sData.categories || []);
    setPaymentAccounts(sData.paymentAccounts || []);
    setTxs(tData.items || []);
  }, [filterType]);

  useEffect(() => {
    loadDeposits();
  }, [loadDeposits]);

  useEffect(() => {
    loadLedger();
  }, [loadLedger]);

  const handleCreateMonth = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingMonth(true);
    setMsg(null);
    setErr(null);
    try {
      const periodMonth = `${newMonthForm.year}-${newMonthForm.month}`;
      const res = await fetch("/api/finance/contributions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          periodMonth,
          amount: Number(newMonthForm.amount),
          notes: newMonthForm.notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || dict.common.error);
      setMsg(
        lang === "bn"
          ? `${data.periodMonth} মাসের চাঁদা ${data.memberCount} জন সদস্যের জন্য তৈরি হয়েছে!`
          : `Created ${data.periodMonth} deposit requirement for ${data.memberCount} active members!`
      );
      setShowNewMonth(false);
      setSelectedMonth(data.periodMonth);
      await loadDeposits(data.periodMonth);
      await loadLedger();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : dict.common.error);
    } finally {
      setCreatingMonth(false);
    }
  };

  const handleUpdateDeposit = async (id: number, status: "paid" | "pending" | "waived") => {
    setBusyDepositId(id);
    setMsg(null);
    setErr(null);
    try {
      const res = await fetch(`/api/finance/contributions/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || dict.common.error);
      setMsg(
        status === "paid"
          ? lang === "bn"
            ? "চাঁদা পরিশোধিত হয়েছে এবং হিসাব খাতায় যুক্ত হয়েছে!"
            : "Marked as paid and recorded in the Finance Ledger!"
          : dict.common.success
      );
      await Promise.all([loadDeposits(), loadLedger()]);
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : dict.common.error);
    } finally {
      setBusyDepositId(null);
    }
  };

  const filteredCats = categories.filter((c) => c.tx_type === txForm.txType);

  const handleRecordTx = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingTx(true);
    setMsg(null);
    setErr(null);
    try {
      const catId = txForm.categoryId || String(filteredCats[0]?.id || "");
      const accId = txForm.paymentAccountId || String(paymentAccounts[0]?.id || "");
      const res = await fetch("/api/finance/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          txDate: txForm.txDate,
          txType: txForm.txType,
          categoryId: Number(catId),
          paymentAccountId: Number(accId),
          paymentMethod: txForm.paymentMethod,
          amount: Number(txForm.amount),
          description: txForm.description,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || dict.common.error);
      setMsg(`${dict.common.success} • ${data.refId}`);
      setShowTxForm(false);
      setTxForm({ ...txForm, amount: "", description: "" });
      await loadLedger();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : dict.common.error);
    } finally {
      setSavingTx(false);
    }
  };

  const handleReverse = async (id: number) => {
    const reason = window.prompt(lang === "bn" ? "রিভার্সের কারণ লিখুন:" : "Reason for reversal:");
    if (!reason) return;
    setBusyTxId(id);
    try {
      const res = await fetch(`/api/finance/transactions/${id}/reverse`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason }),
      });
      const data = await res.json();
      if (res.ok) {
        setMsg(`${dict.status.reversed}: ${data.reversalEntryNo}`);
        await loadLedger();
      } else {
        setErr(data.error || dict.common.error);
      }
    } finally {
      setBusyTxId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="inline-flex rounded-md border border-[#dfe4de] bg-white p-0.5">
          <button
            type="button"
            onClick={() => setTab("deposits")}
            className={`rounded px-4 py-1.5 text-xs font-semibold cursor-pointer ${
              tab === "deposits" ? "bg-[#14452f] text-white" : "text-[#37423c]"
            }`}
          >
            {lang === "bn" ? "মাসিক চাঁদা" : "Monthly Deposits"}
          </button>
          <button
            type="button"
            onClick={() => setTab("ledger")}
            className={`rounded px-4 py-1.5 text-xs font-semibold cursor-pointer ${
              tab === "ledger" ? "bg-[#14452f] text-white" : "text-[#37423c]"
            }`}
          >
            {lang === "bn" ? "লেনদেন ও হিসাব" : "Ledger & Transactions"}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {tab === "deposits" ? (
            <button
              type="button"
              onClick={() => setShowNewMonth((v) => !v)}
              className="btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs cursor-pointer"
            >
              <CalendarPlus className="h-3.5 w-3.5" />
              {lang === "bn" ? "নতুন মাসের চাঁদা তৈরি" : "New Month Deposit"}
            </button>
          ) : (
            <>
              <a href="/api/finance/export" className="btn-outline inline-flex items-center gap-1.5 px-3 py-2 text-xs">
                <Download className="h-3.5 w-3.5" />
                {dict.common.exportCsv}
              </a>
              <button type="button" onClick={() => window.print()} className="btn-outline inline-flex items-center gap-1.5 px-3 py-2 text-xs cursor-pointer">
                <Printer className="h-3.5 w-3.5" />
                {dict.common.print}
              </button>
              <button
                type="button"
                onClick={() => setShowTxForm((v) => !v)}
                className="btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                {dict.admin.recordTx}
              </button>
            </>
          )}
        </div>
      </div>

      {msg && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          {msg}
        </div>
      )}
      {err && (
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-800">
          {err}
        </div>
      )}

      {/* TAB 1: MONTHLY DEPOSITS */}
      {tab === "deposits" && (
        <div className="space-y-5">
          {showNewMonth && (
            <form onSubmit={handleCreateMonth} className="card-surface p-5 space-y-4">
              <h3 className="text-sm font-bold text-[#14271e]">
                {lang === "bn"
                  ? "সকল সক্রিয় সদস্যের জন্য নতুন মাসের চাঁদা নির্ধারণ করুন"
                  : "Create Deposit Requirement for All Active Members"}
              </h3>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    {lang === "bn" ? "বছর (Year) *" : "Year *"}
                  </label>
                  <select
                    required
                    value={newMonthForm.year}
                    onChange={(e) => setNewMonthForm({ ...newMonthForm, year: e.target.value })}
                    className="w-full rounded-md border border-[#dfe4de] bg-white px-3 py-2 text-sm"
                  >
                    {YEARS.map((y) => (
                      <option key={y} value={y}>{y}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    {lang === "bn" ? "মাস (Month) *" : "Month *"}
                  </label>
                  <select
                    required
                    value={newMonthForm.month}
                    onChange={(e) => setNewMonthForm({ ...newMonthForm, month: e.target.value })}
                    className="w-full rounded-md border border-[#dfe4de] bg-white px-3 py-2 text-sm"
                  >
                    {MONTHS.map((m) => (
                      <option key={m.value} value={m.value}>
                        {lang === "bn" ? m.bn : m.en}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    {lang === "bn" ? "চাঁদার পরিমাণ (৳) *" : "Amount (BDT) *"}
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={newMonthForm.amount}
                    onChange={(e) => setNewMonthForm({ ...newMonthForm, amount: e.target.value })}
                    className="w-full rounded-md border border-[#dfe4de] px-3 py-2 text-sm"
                  />
                  <div className="mt-1 text-[10px] text-[#5b665f]">
                    {lang === "bn"
                      ? `গত মাসের ভিত্তিতে ডিফল্ট: ৳${defaultDepositAmount}`
                      : `Auto-filled from last month (default ৳${defaultDepositAmount})`}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    {lang === "bn" ? "মন্তব্য (ঐচ্ছিক)" : "Remarks (Optional)"}
                  </label>
                  <input
                    value={newMonthForm.notes}
                    onChange={(e) => setNewMonthForm({ ...newMonthForm, notes: e.target.value })}
                    className="w-full rounded-md border border-[#dfe4de] px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={creatingMonth}
                  className="btn-primary inline-flex items-center gap-1.5 px-5 py-2 text-xs disabled:opacity-60 cursor-pointer"
                >
                  {creatingMonth && <Spinner className="h-3.5 w-3.5" />}
                  {creatingMonth ? dict.common.loading : dict.common.save}
                </button>
                <button type="button" onClick={() => setShowNewMonth(false)} className="btn-outline px-4 py-2 text-xs cursor-pointer">
                  {dict.common.cancel}
                </button>
              </div>
            </form>
          )}

          {/* Month Filter + Summary */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="card-surface p-4">
              <div className="text-xs text-[#5b665f]">{lang === "bn" ? "মোট নির্ধারিত" : "Total Expected"}</div>
              <div className="mt-1 text-xl font-bold text-[#14271e]">{formatCurrency(depSummary.totalExpected, lang)}</div>
            </div>
            <div className="card-surface p-4">
              <div className="text-xs text-[#5b665f]">{lang === "bn" ? "মোট আদায়" : "Collected"} ({depSummary.paidCount})</div>
              <div className="mt-1 text-xl font-bold text-emerald-700">{formatCurrency(depSummary.totalCollected, lang)}</div>
            </div>
            <div className="card-surface p-4">
              <div className="text-xs text-[#5b665f]">
                {lang === "bn" ? "মোট বকেয়া" : "Total Due"} ({depSummary.pendingCount}
                {depSummary.submittedCount > 0
                  ? lang === "bn"
                    ? ` + ${depSummary.submittedCount} জমা`
                    : ` + ${depSummary.submittedCount} submitted`
                  : ""}
                )
              </div>
              <div className="mt-1 text-xl font-bold text-amber-700">{formatCurrency(depSummary.totalDue, lang)}</div>
            </div>
            <div className="card-surface p-4">
              <label className="block text-xs text-[#5b665f] mb-1">
                {lang === "bn" ? "মাস নির্বাচন করুন" : "Filter by Month"}
              </label>
              <select
                value={selectedMonth}
                onChange={(e) => {
                  setSelectedMonth(e.target.value);
                  loadDeposits(e.target.value);
                }}
                className="w-full rounded-md border border-[#dfe4de] bg-white px-2.5 py-1.5 text-sm font-semibold"
              >
                <option value="all">{lang === "bn" ? "সকল মাস" : "All Months"}</option>
                {months.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="card-surface overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#f7f8f6] text-xs font-semibold text-[#5b665f]">
                <tr>
                  <th className="px-4 py-3">{lang === "bn" ? "সদস্য" : "Member"}</th>
                  <th className="px-4 py-3">{lang === "bn" ? "মাস" : "Month"}</th>
                  <th className="px-4 py-3">{dict.common.amount}</th>
                  <th className="px-4 py-3">{dict.common.status}</th>
                  <th className="px-4 py-3">{dict.common.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef1ed]">
                {deposits.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-xs text-[#5b665f]">
                      {lang === "bn"
                        ? 'এখনো কোনো মাসের চাঁদা তৈরি করা হয়নি। উপরে "নতুন মাসের চাঁদা তৈরি" বাটনে ক্লিক করুন।'
                        : 'No monthly deposits yet. Click "New Month Deposit" above to create one.'}
                    </td>
                  </tr>
                ) : (
                  deposits.map((d) => (
                    <tr key={d.id}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          {d.photo_url ? (
                            <img src={d.photo_url} alt="" className="h-8 w-8 rounded-full object-cover shrink-0 border border-[#dfe4de]" />
                          ) : (
                            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#eaf2ed] text-xs font-bold text-[#14452f] shrink-0">
                              {(d.full_name_en || d.full_name_bn || "S").slice(0, 1).toUpperCase()}
                            </div>
                          )}
                          <div>
                            <div className="font-semibold text-xs">{pickText(lang, d.full_name_bn, d.full_name_en)}</div>
                            <div className="font-mono text-[10px] text-[#5b665f]">{d.membership_id}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs font-medium">{d.period_month}</td>
                      <td className="px-4 py-3 text-sm font-bold">{formatCurrency(d.amount, lang)}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={d.status} />
                        {d.paid_at && (
                          <div className="text-[10px] text-[#5b665f] mt-0.5">{formatDate(d.paid_at, lang)}</div>
                        )}
                        {d.payment_method && (
                          <div className="text-[10px] font-medium text-[#1b365d] mt-0.5 uppercase">
                            {d.payment_method}
                            {d.paid_to_name ? ` → ${d.paid_to_name}` : ""}
                          </div>
                        )}
                        {d.payment_ref && (
                          <div className="font-mono text-[10px] text-[#5b665f]">
                            {lang === "bn" ? "রেফ:" : "Ref:"} {d.payment_ref}
                          </div>
                        )}
                        {d.attachment_url && (
                          <a
                            href={d.attachment_url}
                            target="_blank"
                            rel="noreferrer"
                            download={d.attachment_name || `deposit-${d.period_month}`}
                            className="mt-1 inline-flex items-center gap-1 rounded bg-[#edf1f7] px-2 py-0.5 text-[10px] font-semibold text-[#1b365d] hover:underline"
                          >
                            📎 {d.attachment_name || (lang === "bn" ? "সংযুক্তি দেখুন" : "View Proof")}
                          </a>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {d.status === "submitted" && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              disabled={busyDepositId === d.id}
                              onClick={() => handleUpdateDeposit(d.id, "paid")}
                              className="inline-flex items-center gap-1 rounded bg-[#14452f] px-2.5 py-1 text-xs font-semibold text-white disabled:opacity-50 cursor-pointer"
                            >
                              {busyDepositId === d.id ? <Spinner className="h-3 w-3" /> : <Check className="h-3 w-3" />}
                              {lang === "bn" ? "নিশ্চিত করুন" : "Confirm Paid"}
                            </button>
                            <button
                              type="button"
                              disabled={busyDepositId === d.id}
                              onClick={() => handleUpdateDeposit(d.id, "pending")}
                              className="btn-outline px-2 py-1 text-[11px] disabled:opacity-50 cursor-pointer"
                            >
                              {lang === "bn" ? "বকেয়া রাখুন" : "Back to Due"}
                            </button>
                          </div>
                        )}
                        {d.status === "pending" && (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={busyDepositId === d.id}
                              onClick={() => handleUpdateDeposit(d.id, "paid")}
                              className="inline-flex items-center gap-1 rounded bg-[#14452f] px-2.5 py-1 text-xs font-semibold text-white disabled:opacity-50 cursor-pointer"
                            >
                              {busyDepositId === d.id ? <Spinner className="h-3 w-3" /> : <Check className="h-3 w-3" />}
                              {lang === "bn" ? "পরিশোধিত" : "Mark Paid"}
                            </button>
                            <button
                              type="button"
                              disabled={busyDepositId === d.id}
                              onClick={() => handleUpdateDeposit(d.id, "waived")}
                              className="btn-outline px-2 py-1 text-[11px] disabled:opacity-50 cursor-pointer"
                            >
                              {dict.member.waived}
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: LEDGER & TRANSACTIONS */}
      {tab === "ledger" && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="card-surface p-4">
              <div className="text-xs text-[#5b665f]">{dict.admin.kpiAvailableBalance}</div>
              <div className="mt-1 text-xl font-bold text-[#14452f]">{formatCurrency(summary.availableBalance, lang)}</div>
            </div>
            <div className="card-surface p-4">
              <div className="text-xs text-[#5b665f]">{dict.admin.kpiTotalIncome}</div>
              <div className="mt-1 text-xl font-bold text-emerald-700">{formatCurrency(summary.totalIncome, lang)}</div>
            </div>
            <div className="card-surface p-4">
              <div className="text-xs text-[#5b665f]">{dict.admin.kpiTotalExpense}</div>
              <div className="mt-1 text-xl font-bold text-red-700">{formatCurrency(summary.totalExpense, lang)}</div>
            </div>
            <div className="card-surface p-4">
              <div className="text-xs text-[#5b665f]">{dict.member.pendingDues}</div>
              <div className="mt-1 text-xl font-bold text-amber-700">{formatCurrency(summary.outstandingDues, lang)}</div>
            </div>
          </div>

          {showTxForm && (
            <form onSubmit={handleRecordTx} className="card-surface p-5 space-y-4 no-print">
              <h3 className="text-sm font-bold text-[#14271e]">{dict.admin.recordTx}</h3>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <select
                  value={txForm.txType}
                  onChange={(e) => setTxForm({ ...txForm, txType: e.target.value as "income" | "expense", categoryId: "" })}
                  className="rounded-md border border-[#dfe4de] bg-white px-3 py-2 text-sm"
                >
                  <option value="income">{dict.status.income}</option>
                  <option value="expense">{dict.status.expense}</option>
                </select>
                <select
                  required
                  value={txForm.categoryId || String(filteredCats[0]?.id || "")}
                  onChange={(e) => setTxForm({ ...txForm, categoryId: e.target.value })}
                  className="rounded-md border border-[#dfe4de] bg-white px-3 py-2 text-sm"
                >
                  {filteredCats.map((c) => (
                    <option key={c.id} value={c.id}>{pickText(lang, c.name_bn, c.name_en)}</option>
                  ))}
                </select>
                <select
                  required
                  value={txForm.paymentAccountId || String(paymentAccounts[0]?.id || "")}
                  onChange={(e) => setTxForm({ ...txForm, paymentAccountId: e.target.value })}
                  className="rounded-md border border-[#dfe4de] bg-white px-3 py-2 text-sm"
                >
                  {paymentAccounts.map((a) => (
                    <option key={a.id} value={a.id}>{pickText(lang, a.name_bn, a.name_en)}</option>
                  ))}
                </select>
                <input type="date" required value={txForm.txDate} onChange={(e) => setTxForm({ ...txForm, txDate: e.target.value })} className="rounded-md border border-[#dfe4de] px-3 py-2 text-sm" />
                <select value={txForm.paymentMethod} onChange={(e) => setTxForm({ ...txForm, paymentMethod: e.target.value })} className="rounded-md border border-[#dfe4de] bg-white px-3 py-2 text-sm">
                  {Object.entries(dict.paymentMethods as Record<string, string>).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
                <input type="number" required min="1" step="0.01" placeholder={dict.common.bdt + " *"} value={txForm.amount} onChange={(e) => setTxForm({ ...txForm, amount: e.target.value })} className="rounded-md border border-[#dfe4de] px-3 py-2 text-sm" />
              </div>
              <input required placeholder={dict.common.description + " *"} value={txForm.description} onChange={(e) => setTxForm({ ...txForm, description: e.target.value })} className="w-full rounded-md border border-[#dfe4de] px-3 py-2 text-sm" />
              <div className="flex gap-2">
                <button type="submit" disabled={savingTx} className="btn-primary inline-flex items-center gap-1.5 px-5 py-2 text-xs disabled:opacity-60 cursor-pointer">
                  {savingTx && <Spinner className="h-3.5 w-3.5" />}
                  {savingTx ? dict.common.loading : dict.common.save}
                </button>
                <button type="button" onClick={() => setShowTxForm(false)} className="btn-outline px-4 py-2 text-xs cursor-pointer">
                  {dict.common.cancel}
                </button>
              </div>
            </form>
          )}

          <div className="card-surface overflow-hidden">
            <div className="flex items-center gap-2 border-b border-[#dfe4de] px-4 py-3 no-print">
              {["all", "income", "expense"].map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setFilterType(t)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold cursor-pointer ${
                    filterType === t ? "bg-[#14452f] text-white" : "bg-[#f1f4f0] text-[#37423c]"
                  }`}
                >
                  {t === "all" ? dict.common.all : t === "income" ? dict.status.income : dict.status.expense}
                </button>
              ))}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#f7f8f6] text-xs font-semibold text-[#5b665f]">
                  <tr>
                    <th className="px-4 py-3">Ref</th>
                    <th className="px-4 py-3">{dict.common.date}</th>
                    <th className="px-4 py-3">{dict.common.category}</th>
                    <th className="px-4 py-3">{dict.common.description}</th>
                    <th className="px-4 py-3">{dict.common.amount}</th>
                    <th className="px-4 py-3">{dict.common.status}</th>
                    <th className="px-4 py-3 no-print">{dict.common.actions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eef1ed]">
                  {txs.map((tx) => (
                    <tr key={tx.id}>
                      <td className="px-4 py-3 font-mono text-[11px] text-[#1b365d]">{tx.ref_id}</td>
                      <td className="px-4 py-3 text-xs text-[#5b665f] whitespace-nowrap">{formatDate(tx.tx_date, lang)}</td>
                      <td className="px-4 py-3 text-xs font-medium">{pickText(lang, tx.category_name_bn, tx.category_name_en)}</td>
                      <td className="px-4 py-3 text-xs text-[#37423c] max-w-xs truncate">{tx.description}</td>
                      <td className={`px-4 py-3 text-sm font-bold whitespace-nowrap ${tx.tx_type === "income" ? "text-emerald-700" : "text-red-700"}`}>
                        {tx.tx_type === "income" ? "+" : "-"}
                        {formatCurrency(tx.amount, lang)}
                      </td>
                      <td className="px-4 py-3"><StatusBadge status={tx.status} /></td>
                      <td className="px-4 py-3 no-print">
                        {tx.status !== "reversed" && (
                          <button
                            type="button"
                            disabled={busyTxId === tx.id}
                            onClick={() => handleReverse(tx.id)}
                            className="inline-flex items-center gap-1 rounded border border-red-200 px-2 py-1 text-[11px] font-medium text-red-700 hover:bg-red-50 disabled:opacity-50 cursor-pointer"
                          >
                            {busyTxId === tx.id ? <Spinner className="h-3 w-3" /> : <RotateCcw className="h-3 w-3" />}
                            {dict.admin.reverseTx}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import { useState, useEffect, useCallback } from "react";
import { Download, Plus, RotateCcw, Printer } from "lucide-react";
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
  membership_id: string | null;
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

export default function AdminFinancePage() {
  const { lang, dict } = useLanguage();
  const [summary, setSummary] = useState({
    totalIncome: 0,
    totalExpense: 0,
    availableBalance: 0,
    monthIncome: 0,
    monthExpense: 0,
    outstandingDues: 0,
  });
  const [txs, setTxs] = useState<TxRow[]>([]);
  const [categories, setCategories] = useState<TxCat[]>([]);
  const [paymentAccounts, setPaymentAccounts] = useState<PayAcc[]>([]);
  const [filterType, setFilterType] = useState("all");
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const [form, setForm] = useState({
    txDate: new Date().toISOString().slice(0, 10),
    txType: "income" as "income" | "expense",
    categoryId: "",
    paymentAccountId: "",
    paymentMethod: "bank",
    amount: "",
    description: "",
  });

  const load = useCallback(async () => {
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
    load();
  }, [load]);

  const filteredCats = categories.filter((c) => c.tx_type === form.txType);

  const handleRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    setErr(null);
    try {
      const catId = form.categoryId || String(filteredCats[0]?.id || "");
      const accId = form.paymentAccountId || String(paymentAccounts[0]?.id || "");

      const res = await fetch("/api/finance/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          txDate: form.txDate,
          txType: form.txType,
          categoryId: Number(catId),
          paymentAccountId: Number(accId),
          paymentMethod: form.paymentMethod,
          amount: Number(form.amount),
          description: form.description,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setMsg(`${dict.common.success} • ${data.refId} (${data.entryNo})`);
        setShowForm(false);
        setForm({ ...form, amount: "", description: "" });
        await load();
      } else {
        setErr(data.error || dict.common.error);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleReverse = async (id: number) => {
    const reason = window.prompt(
      lang === "bn" ? "রিভার্সের কারণ লিখুন:" : "Reason for reversal:"
    );
    if (!reason) return;
    setBusyId(id);
    try {
      const res = await fetch(`/api/finance/transactions/${id}/reverse`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason }),
      });
      const data = await res.json();
      if (res.ok) {
        setMsg(`${dict.status.reversed}: ${data.reversalEntryNo}`);
        await load();
      } else {
        setErr(data.error || dict.common.error);
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div>
          <h2 className="text-xl font-bold text-[#14271e]">{dict.admin.finance}</h2>
          <p className="text-xs text-[#5b665f]">
            {lang === "bn"
              ? "ডাবল-এন্ট্রি অ্যাকাউন্টিং ও অপরিবর্তনীয় জার্নাল এন্ট্রি সহ তহবিল ব্যবস্থাপনা।"
              : "Double-entry cooperative accounting with immutable reversal entries."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/api/finance/export"
            className="btn-outline inline-flex items-center gap-1.5 px-3 py-2 text-xs"
          >
            <Download className="h-3.5 w-3.5" />
            {dict.common.exportCsv}
          </a>
          <button
            type="button"
            onClick={() => window.print()}
            className="btn-outline inline-flex items-center gap-1.5 px-3 py-2 text-xs cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" />
            {dict.common.print}
          </button>
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            {dict.admin.recordTx}
          </button>
        </div>
      </div>

      {/* Live Financial Summary */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="card-surface p-4">
          <div className="text-xs text-[#5b665f]">{dict.admin.kpiAvailableBalance}</div>
          <div className="mt-1 text-xl font-bold text-[#14452f]">
            {formatCurrency(summary.availableBalance, lang)}
          </div>
        </div>
        <div className="card-surface p-4">
          <div className="text-xs text-[#5b665f]">{dict.admin.kpiTotalIncome}</div>
          <div className="mt-1 text-xl font-bold text-emerald-700">
            {formatCurrency(summary.totalIncome, lang)}
          </div>
        </div>
        <div className="card-surface p-4">
          <div className="text-xs text-[#5b665f]">{dict.admin.kpiTotalExpense}</div>
          <div className="mt-1 text-xl font-bold text-red-700">
            {formatCurrency(summary.totalExpense, lang)}
          </div>
        </div>
        <div className="card-surface p-4">
          <div className="text-xs text-[#5b665f]">{dict.member.pendingDues}</div>
          <div className="mt-1 text-xl font-bold text-amber-700">
            {formatCurrency(summary.outstandingDues, lang)}
          </div>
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

      {showForm && (
        <form onSubmit={handleRecord} className="card-surface p-5 space-y-4 no-print">
          <h3 className="text-sm font-bold text-[#14271e]">{dict.admin.recordTx}</h3>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <select
              value={form.txType}
              onChange={(e) =>
                setForm({
                  ...form,
                  txType: e.target.value as "income" | "expense",
                  categoryId: "",
                })
              }
              className="rounded-md border border-[#dfe4de] bg-white px-3 py-2 text-sm"
            >
              <option value="income">{dict.status.income}</option>
              <option value="expense">{dict.status.expense}</option>
            </select>

            <select
              required
              value={form.categoryId || String(filteredCats[0]?.id || "")}
              onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
              className="rounded-md border border-[#dfe4de] bg-white px-3 py-2 text-sm"
            >
              {filteredCats.map((c) => (
                <option key={c.id} value={c.id}>
                  {pickText(lang, c.name_bn, c.name_en)}
                </option>
              ))}
            </select>

            <select
              required
              value={form.paymentAccountId || String(paymentAccounts[0]?.id || "")}
              onChange={(e) => setForm({ ...form, paymentAccountId: e.target.value })}
              className="rounded-md border border-[#dfe4de] bg-white px-3 py-2 text-sm"
            >
              {paymentAccounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {pickText(lang, a.name_bn, a.name_en)}
                </option>
              ))}
            </select>

            <input
              type="date"
              required
              value={form.txDate}
              onChange={(e) => setForm({ ...form, txDate: e.target.value })}
              className="rounded-md border border-[#dfe4de] px-3 py-2 text-sm"
            />

            <select
              value={form.paymentMethod}
              onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
              className="rounded-md border border-[#dfe4de] bg-white px-3 py-2 text-sm"
            >
              {Object.entries(dict.paymentMethods as Record<string, string>).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>

            <input
              type="number"
              required
              min="1"
              step="0.01"
              placeholder={dict.common.bdt + " *"}
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
              className="rounded-md border border-[#dfe4de] px-3 py-2 text-sm"
            />
          </div>

          <input
            required
            placeholder={dict.common.description + " *"}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="w-full rounded-md border border-[#dfe4de] px-3 py-2 text-sm"
          />

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={saving}
              className="btn-primary inline-flex items-center gap-1.5 px-5 py-2 text-xs disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
            >
              {saving && <Spinner className="h-3.5 w-3.5" />}
              {saving ? dict.common.loading : dict.common.save}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => setShowForm(false)}
              className="btn-outline px-4 py-2 text-xs cursor-pointer"
            >
              {dict.common.cancel}
            </button>
          </div>
        </form>
      )}

      {/* Transactions Ledger Table */}
      <div className="card-surface overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#dfe4de] px-4 py-3 no-print">
          <div className="flex gap-2">
            {["all", "income", "expense"].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setFilterType(t)}
                className={`rounded-full px-3 py-1 text-xs font-semibold cursor-pointer ${
                  filterType === t
                    ? "bg-[#14452f] text-white"
                    : "bg-[#f1f4f0] text-[#37423c]"
                }`}
              >
                {t === "all"
                  ? dict.common.all
                  : t === "income"
                  ? dict.status.income
                  : dict.status.expense}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#f7f8f6] text-xs font-semibold text-[#5b665f]">
              <tr>
                <th className="px-4 py-3">Ref / JE</th>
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
                  <td className="px-4 py-3 font-mono text-[11px] text-[#1b365d]">
                    <div>{tx.ref_id}</div>
                    <div className="text-[#78837c]">{tx.entry_no}</div>
                  </td>
                  <td className="px-4 py-3 text-xs text-[#5b665f] whitespace-nowrap">
                    {formatDate(tx.tx_date, lang)}
                  </td>
                  <td className="px-4 py-3 text-xs font-medium">
                    <div>{pickText(lang, tx.category_name_bn, tx.category_name_en)}</div>
                    <div className="text-[11px] text-[#78837c]">
                      {pickText(lang, tx.account_name_bn, tx.account_name_en)}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-[#37423c] max-w-xs truncate">
                    {tx.description}
                  </td>
                  <td
                    className={`px-4 py-3 text-sm font-bold whitespace-nowrap ${
                      tx.tx_type === "income" ? "text-emerald-700" : "text-red-700"
                    }`}
                  >
                    {tx.tx_type === "income" ? "+" : "-"}
                    {formatCurrency(tx.amount, lang)}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={tx.status} />
                  </td>
                  <td className="px-4 py-3 no-print">
                    {tx.status !== "reversed" && (
                      <button
                        type="button"
                        disabled={busyId === tx.id}
                        onClick={() => handleReverse(tx.id)}
                        title={dict.admin.reverseTx}
                        className="inline-flex items-center gap-1 rounded border border-red-200 px-2 py-1 text-[11px] font-medium text-red-700 hover:bg-red-50 disabled:opacity-50 cursor-pointer"
                      >
                        {busyId === tx.id ? <Spinner className="h-3 w-3" /> : <RotateCcw className="h-3 w-3" />}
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
  );
}

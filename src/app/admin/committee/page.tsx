"use client";

import { useState, useEffect, useCallback } from "react";
import { Plus, Trash2 } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { Spinner } from "@/components/Spinner";
import { pickText } from "@/lib/utils";

interface CommitteeRow {
  id: number;
  full_name_bn: string;
  full_name_en: string;
  position_bn: string;
  position_en: string;
  department_bn: string | null;
  department_en: string | null;
  phone: string | null;
  term_label: string;
}

export default function AdminCommitteePage() {
  const { lang, dict } = useLanguage();
  const [items, setItems] = useState<CommitteeRow[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [form, setForm] = useState({
    fullNameBn: "",
    fullNameEn: "",
    positionBn: "",
    positionEn: "",
    departmentBn: "",
    departmentEn: "",
    phone: "",
    termLabel: "2025-2027",
    displayOrder: "10",
  });

  const load = useCallback(async () => {
    const res = await fetch("/api/committee");
    const data = await res.json();
    setItems(data.items || []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/committee", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (res.ok) {
        setShowForm(false);
        setForm({
          fullNameBn: "",
          fullNameEn: "",
          positionBn: "",
          positionEn: "",
          departmentBn: "",
          departmentEn: "",
          phone: "",
          termLabel: "2025-2027",
          displayOrder: "10",
        });
        await load();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async (id: number) => {
    setBusyId(id);
    try {
      await fetch(`/api/committee?id=${id}`, { method: "DELETE" });
      await load();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-[#14271e]">{dict.admin.committee}</h2>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          {dict.admin.addMember}
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleAdd} className="card-surface p-5 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <input
              required
              placeholder="নাম (বাংলা) *"
              value={form.fullNameBn}
              onChange={(e) => setForm({ ...form, fullNameBn: e.target.value })}
              className="rounded-md border border-[#dfe4de] px-3 py-2 text-sm"
            />
            <input
              required
              placeholder="Name (English) *"
              value={form.fullNameEn}
              onChange={(e) => setForm({ ...form, fullNameEn: e.target.value })}
              className="rounded-md border border-[#dfe4de] px-3 py-2 text-sm"
            />
            <input
              required
              placeholder="পদবি (বাংলা) *"
              value={form.positionBn}
              onChange={(e) => setForm({ ...form, positionBn: e.target.value })}
              className="rounded-md border border-[#dfe4de] px-3 py-2 text-sm"
            />
            <input
              required
              placeholder="Position (English) *"
              value={form.positionEn}
              onChange={(e) => setForm({ ...form, positionEn: e.target.value })}
              className="rounded-md border border-[#dfe4de] px-3 py-2 text-sm"
            />
            <input
              placeholder={dict.common.phone}
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="rounded-md border border-[#dfe4de] px-3 py-2 text-sm"
            />
            <input
              placeholder="Term (e.g. 2025-2027)"
              value={form.termLabel}
              onChange={(e) => setForm({ ...form, termLabel: e.target.value })}
              className="rounded-md border border-[#dfe4de] px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="btn-primary inline-flex items-center gap-1.5 px-5 py-2 text-xs disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
          >
            {saving && <Spinner className="h-3.5 w-3.5" />}
            {saving ? dict.common.loading : dict.common.save}
          </button>
        </form>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((c) => (
          <div key={c.id} className="card-surface p-4 flex items-start justify-between gap-3">
            <div>
              <div className="font-bold text-sm text-[#14271e]">
                {pickText(lang, c.full_name_bn, c.full_name_en)}
              </div>
              <div className="text-xs font-semibold text-[#14452f]">
                {pickText(lang, c.position_bn, c.position_en)}
              </div>
              <div className="mt-1 text-xs text-[#5b665f]">
                {c.term_label} • {c.phone || "—"}
              </div>
            </div>
            <button
              type="button"
              disabled={busyId === c.id}
              onClick={() => handleRemove(c.id)}
              className="rounded border border-red-200 p-1.5 text-red-700 hover:bg-red-50 disabled:opacity-50 cursor-pointer"
            >
              {busyId === c.id ? <Spinner className="h-3.5 w-3.5" /> : <Trash2 className="h-3.5 w-3.5" />}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

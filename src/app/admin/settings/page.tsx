"use client";

import { useState, useEffect } from "react";
import { useLanguage } from "@/components/LanguageProvider";
import { Spinner } from "@/components/Spinner";
import { formatDateTime } from "@/lib/utils";

interface ContactMsg {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  subject: string;
  message: string;
  created_at: string;
}

export default function AdminSettingsPage() {
  const { lang, dict } = useLanguage();
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [messages, setMessages] = useState<ContactMsg[]>([]);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      fetch("/api/settings").then((r) => r.json()),
      fetch("/api/contact").then((r) => r.json()),
    ]).then(([sData, cData]) => {
      if (sData.settings) setSettings(sData.settings);
      setMessages(cData.items || []);
    });
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      if (res.ok) setMsg(dict.common.success);
      else setMsg(dict.common.error);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-bold text-[#14271e]">{dict.admin.settings}</h2>

      {msg && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs text-emerald-800">
          {msg}
        </div>
      )}

      <form onSubmit={handleSave} className="card-surface p-6 space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold mb-1">Org Name (Bangla)</label>
            <input
              value={settings.org_name_bn || ""}
              onChange={(e) => setSettings({ ...settings, org_name_bn: e.target.value })}
              className="w-full rounded-md border border-[#dfe4de] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Org Name (English)</label>
            <input
              value={settings.org_name_en || ""}
              onChange={(e) => setSettings({ ...settings, org_name_en: e.target.value })}
              className="w-full rounded-md border border-[#dfe4de] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Phone</label>
            <input
              value={settings.org_phone || ""}
              onChange={(e) => setSettings({ ...settings, org_phone: e.target.value })}
              className="w-full rounded-md border border-[#dfe4de] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Email</label>
            <input
              value={settings.org_email || ""}
              onChange={(e) => setSettings({ ...settings, org_email: e.target.value })}
              className="w-full rounded-md border border-[#dfe4de] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Default Monthly Fee (BDT)</label>
            <input
              value={settings.default_monthly_fee || ""}
              onChange={(e) =>
                setSettings({ ...settings, default_monthly_fee: e.target.value })
              }
              className="w-full rounded-md border border-[#dfe4de] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Fiscal Year</label>
            <input
              value={settings.fiscal_year || ""}
              onChange={(e) => setSettings({ ...settings, fiscal_year: e.target.value })}
              className="w-full rounded-md border border-[#dfe4de] px-3 py-2 text-sm"
            />
          </div>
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

      {/* Contact Messages Inbox */}
      <div className="card-surface overflow-hidden">
        <div className="border-b border-[#dfe4de] px-5 py-4">
          <h3 className="text-sm font-bold text-[#14271e]">
            {lang === "bn" ? "যোগাযোগ ইনবক্স" : "Contact Messages Inbox"}
          </h3>
        </div>
        <div className="divide-y divide-[#eef1ed]">
          {messages.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#5b665f]">
              {dict.common.noData}
            </div>
          ) : (
            messages.map((m) => (
              <div key={m.id} className="p-4 text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#14271e]">{m.subject}</span>
                  <span className="text-[11px] text-[#5b665f]">
                    {formatDateTime(m.created_at, lang)}
                  </span>
                </div>
                <div className="text-xs text-[#1b365d] mt-0.5">
                  {m.name} • {m.email} {m.phone ? `• ${m.phone}` : ""}
                </div>
                <p className="mt-1.5 text-xs text-[#4e5a53]">{m.message}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

"use client";

import { useState, useEffect, useCallback } from "react";
import { Plus, Trash2 } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { StatusBadge } from "@/components/StatusBadge";
import { Spinner } from "@/components/Spinner";
import { formatDateTime, pickText } from "@/lib/utils";

interface EventRow {
  id: number;
  title_bn: string;
  title_en: string;
  event_type: string;
  location_bn: string;
  location_en: string;
  start_at: string;
  status: string;
}

export default function AdminEventsPage() {
  const { lang, dict } = useLanguage();
  const [events, setEvents] = useState<EventRow[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [form, setForm] = useState({
    titleBn: "",
    titleEn: "",
    eventType: "general_meeting",
    descriptionBn: "",
    descriptionEn: "",
    locationBn: "",
    locationEn: "",
    startAt: "",
  });

  const load = useCallback(async () => {
    const res = await fetch("/api/events");
    const data = await res.json();
    setEvents(data.items || []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, isPublic: true, status: "upcoming" }),
      });
      if (res.ok) {
        setShowForm(false);
        setForm({
          titleBn: "",
          titleEn: "",
          eventType: "general_meeting",
          descriptionBn: "",
          descriptionEn: "",
          locationBn: "",
          locationEn: "",
          startAt: "",
        });
        await load();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    setBusyId(id);
    try {
      await fetch(`/api/events/${id}`, { method: "DELETE" });
      await load();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-[#14271e]">{dict.admin.events}</h2>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          {dict.admin.createEvent}
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleCreate} className="card-surface p-5 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              required
              placeholder="শিরোনাম (বাংলা) *"
              value={form.titleBn}
              onChange={(e) => setForm({ ...form, titleBn: e.target.value })}
              className="rounded-md border border-[#dfe4de] px-3 py-2 text-sm"
            />
            <input
              required
              placeholder="Title (English) *"
              value={form.titleEn}
              onChange={(e) => setForm({ ...form, titleEn: e.target.value })}
              className="rounded-md border border-[#dfe4de] px-3 py-2 text-sm"
            />
            <select
              value={form.eventType}
              onChange={(e) => setForm({ ...form, eventType: e.target.value })}
              className="rounded-md border border-[#dfe4de] bg-white px-3 py-2 text-sm"
            >
              {Object.entries(dict.events.types as Record<string, string>).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
            <input
              type="datetime-local"
              required
              value={form.startAt}
              onChange={(e) => setForm({ ...form, startAt: e.target.value })}
              className="rounded-md border border-[#dfe4de] px-3 py-2 text-sm"
            />
            <input
              required
              placeholder="স্থান (বাংলা) *"
              value={form.locationBn}
              onChange={(e) => setForm({ ...form, locationBn: e.target.value })}
              className="rounded-md border border-[#dfe4de] px-3 py-2 text-sm"
            />
            <input
              required
              placeholder="Location (English) *"
              value={form.locationEn}
              onChange={(e) => setForm({ ...form, locationEn: e.target.value })}
              className="rounded-md border border-[#dfe4de] px-3 py-2 text-sm"
            />
            <textarea
              required
              rows={2}
              placeholder="বিবরণ (বাংলা) *"
              value={form.descriptionBn}
              onChange={(e) => setForm({ ...form, descriptionBn: e.target.value })}
              className="rounded-md border border-[#dfe4de] px-3 py-2 text-sm"
            />
            <textarea
              required
              rows={2}
              placeholder="Description (English) *"
              value={form.descriptionEn}
              onChange={(e) => setForm({ ...form, descriptionEn: e.target.value })}
              className="rounded-md border border-[#dfe4de] px-3 py-2 text-sm"
            />
          </div>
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
              onClick={() => setShowForm(false)}
              className="btn-outline px-4 py-2 text-xs cursor-pointer"
            >
              {dict.common.cancel}
            </button>
          </div>
        </form>
      )}

      <div className="card-surface overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-[#f7f8f6] text-xs font-semibold text-[#5b665f]">
            <tr>
              <th className="px-4 py-3">{lang === "bn" ? "শিরোনাম" : "Title"}</th>
              <th className="px-4 py-3">{dict.events.location}</th>
              <th className="px-4 py-3">{dict.events.time}</th>
              <th className="px-4 py-3">{dict.common.status}</th>
              <th className="px-4 py-3">{dict.common.actions}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#eef1ed]">
            {events.map((ev) => (
              <tr key={ev.id}>
                <td className="px-4 py-3 font-semibold text-[#1b241f]">
                  {pickText(lang, ev.title_bn, ev.title_en)}
                </td>
                <td className="px-4 py-3 text-xs text-[#5b665f]">
                  {pickText(lang, ev.location_bn, ev.location_en)}
                </td>
                <td className="px-4 py-3 text-xs">{formatDateTime(ev.start_at, lang)}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={ev.status} />
                </td>
                <td className="px-4 py-3">
                  <button
                    type="button"
                    disabled={busyId === ev.id}
                    onClick={() => handleDelete(ev.id)}
                    className="rounded border border-red-200 p-1.5 text-red-700 hover:bg-red-50 disabled:opacity-50 cursor-pointer"
                  >
                    {busyId === ev.id ? <Spinner className="h-3.5 w-3.5" /> : <Trash2 className="h-3.5 w-3.5" />}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

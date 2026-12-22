"use client";

import { useState, useEffect } from "react";
import { Calendar as CalIcon, List, MapPin, Clock } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { StatusBadge } from "@/components/StatusBadge";
import { formatDate, formatDateTime, pickText } from "@/lib/utils";

interface EventItem {
  id: number;
  title_bn: string;
  title_en: string;
  event_type: string;
  description_bn: string;
  description_en: string;
  agenda_bn: string | null;
  agenda_en: string | null;
  location_bn: string;
  location_en: string;
  start_at: string;
  end_at: string | null;
  status: string;
}

export default function EventsPage() {
  const { lang, dict } = useLanguage();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [view, setView] = useState<"list" | "calendar">("list");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/events")
      .then((r) => r.json())
      .then((d) => setEvents(d.items || []))
      .finally(() => setLoading(false));
  }, []);

  const groupedByMonth = events.reduce<Record<string, EventItem[]>>((acc, ev) => {
    const key = ev.start_at.slice(0, 7);
    if (!acc[key]) acc[key] = [];
    acc[key].push(ev);
    return acc;
  }, {});

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#14271e] sm:text-3xl">
            {dict.events.title}
          </h1>
          <p className="mt-1.5 text-sm text-[#5b665f]">{dict.events.subtitle}</p>
        </div>

        <div className="inline-flex rounded-md border border-[#dfe4de] bg-white p-0.5 self-start">
          <button
            type="button"
            onClick={() => setView("list")}
            className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-semibold cursor-pointer ${
              view === "list" ? "bg-[#14452f] text-white" : "text-[#37423c]"
            }`}
          >
            <List className="h-3.5 w-3.5" />
            {dict.events.listView}
          </button>
          <button
            type="button"
            onClick={() => setView("calendar")}
            className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-semibold cursor-pointer ${
              view === "calendar" ? "bg-[#14452f] text-white" : "text-[#37423c]"
            }`}
          >
            <CalIcon className="h-3.5 w-3.5" />
            {dict.events.calendarView}
          </button>
        </div>
      </div>

      {loading ? (
        <div className="mt-8 card-surface p-10 text-center text-sm text-[#5b665f]">
          {dict.common.loading}
        </div>
      ) : events.length === 0 ? (
        <div className="mt-8 card-surface p-10 text-center text-sm text-[#5b665f]">
          {dict.events.noEvents}
        </div>
      ) : view === "list" ? (
        <div className="mt-6 space-y-4">
          {events.map((ev) => {
            const typeMap = dict.events.types as Record<string, string>;
            return (
              <div key={ev.id} className="card-surface p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded bg-[#edf1f7] px-2.5 py-0.5 font-semibold text-[#1b365d]">
                      {typeMap[ev.event_type] || ev.event_type}
                    </span>
                    <StatusBadge status={ev.status} />
                  </div>
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#14452f]">
                    <Clock className="h-3.5 w-3.5" />
                    {formatDateTime(ev.start_at, lang)}
                  </div>
                </div>

                <h2 className="mt-3 text-lg font-bold text-[#14271e]">
                  {pickText(lang, ev.title_bn, ev.title_en)}
                </h2>
                <p className="mt-1.5 text-sm text-[#4e5a53]">
                  {pickText(lang, ev.description_bn, ev.description_en)}
                </p>

                <div className="mt-3 flex items-center gap-2 text-xs text-[#5b665f]">
                  <MapPin className="h-3.5 w-3.5 text-[#14452f]" />
                  <span>{pickText(lang, ev.location_bn, ev.location_en)}</span>
                </div>

                {(ev.agenda_bn || ev.agenda_en) && (
                  <div className="mt-4 rounded-md border border-[#e6ebe5] bg-[#f7f8f6] p-3 text-xs text-[#37423c]">
                    <div className="font-semibold text-[#14452f] mb-1">
                      {dict.events.agenda}:
                    </div>
                    <div className="whitespace-pre-line">
                      {pickText(lang, ev.agenda_bn, ev.agenda_en)}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="mt-6 space-y-6">
          {Object.entries(groupedByMonth).map(([month, monthEvents]) => (
            <div key={month} className="card-surface overflow-hidden">
              <div className="border-b border-[#dfe4de] bg-[#eaf2ed] px-5 py-3 text-sm font-bold text-[#14452f]">
                {formatDate(`${month}-01`, lang, { month: "long", year: "numeric" })}
              </div>
              <div className="divide-y divide-[#eef1ed]">
                {monthEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-center gap-4">
                      <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-lg bg-[#1b365d] text-white">
                        <span className="text-lg font-bold leading-none">
                          {ev.start_at.slice(8, 10)}
                        </span>
                      </div>
                      <div>
                        <div className="font-semibold text-[#1b241f]">
                          {pickText(lang, ev.title_bn, ev.title_en)}
                        </div>
                        <div className="text-xs text-[#5b665f]">
                          {pickText(lang, ev.location_bn, ev.location_en)}
                        </div>
                      </div>
                    </div>
                    <StatusBadge status={ev.status} />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

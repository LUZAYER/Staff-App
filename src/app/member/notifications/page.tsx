"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { Spinner } from "@/components/Spinner";
import { formatDateTime, pickText } from "@/lib/utils";

interface NotifItem {
  id: number;
  type: string;
  title_bn: string;
  title_en: string;
  message_bn: string;
  message_en: string;
  link_url: string | null;
  is_read: number;
  created_at: string;
}

export default function NotificationsPage() {
  const { lang, dict } = useLanguage();
  const router = useRouter();
  const [items, setItems] = useState<NotifItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [marking, setMarking] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/notifications", { cache: "no-store" });
      const data = await res.json();
      setItems(data.items || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const markAllRead = async () => {
    setMarking(true);
    try {
      await fetch("/api/notifications/read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ all: true }),
      });
      setItems((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
      window.dispatchEvent(new CustomEvent("sks:notifications-read"));
      router.refresh();
    } finally {
      setMarking(false);
    }
  };

  return (
    <div className="space-y-5 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-[#14271e]">
          {dict.member.myNotifications}
        </h2>
        <button
          type="button"
          onClick={markAllRead}
          disabled={marking}
          className="btn-outline inline-flex items-center gap-1.5 px-3 py-1.5 text-xs disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
        >
          {marking ? <Spinner className="h-3.5 w-3.5" /> : <CheckCheck className="h-3.5 w-3.5 text-[#14452f]" />}
          {dict.admin.markAllRead}
        </button>
      </div>

      <div className="card-surface divide-y divide-[#eef1ed]">
        {loading ? (
          <div className="p-8 text-center text-sm text-[#5b665f]">
            {dict.common.loading}
          </div>
        ) : items.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#5b665f]">
            {dict.common.noData}
          </div>
        ) : (
          items.map((n) => (
            <div
              key={n.id}
              className={`flex items-start gap-3 p-4 ${
                n.is_read ? "bg-white" : "bg-[#eaf2ed]/40"
              }`}
            >
              <Bell
                className={`mt-0.5 h-4 w-4 shrink-0 ${
                  n.is_read ? "text-[#7a857e]" : "text-[#14452f]"
                }`}
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-sm font-bold text-[#14271e]">
                    {pickText(lang, n.title_bn, n.title_en)}
                  </div>
                  <span className="shrink-0 text-[11px] text-[#5b665f]">
                    {formatDateTime(n.created_at, lang)}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#4e5a53]">
                  {pickText(lang, n.message_bn, n.message_en)}
                </p>
                {n.link_url && (
                  <Link
                    href={n.link_url}
                    className="mt-1.5 inline-block text-xs font-semibold text-[#14452f] hover:underline"
                  >
                    {dict.common.view} →
                  </Link>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

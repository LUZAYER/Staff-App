"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell, X } from "lucide-react";
import { useLanguage } from "./LanguageProvider";
import { pickText } from "@/lib/utils";

interface LiveNotif {
  id: number;
  title_bn: string;
  title_en: string;
  message_bn: string;
  message_en: string;
  link_url: string | null;
  is_read: number;
}

export function NotificationCenter() {
  const { lang } = useLanguage();
  const [askPrompt, setAskPrompt] = useState(false);
  const [toast, setToast] = useState<LiveNotif | null>(null);
  const seenIdsRef = useRef<Set<number>>(new Set());
  const initializedRef = useRef(false);

  // Ask for device notification access once per device (when supported & undecided)
  useEffect(() => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    if (Notification.permission === "default") {
      const dismissed = sessionStorage.getItem("sks_notif_prompt_dismissed");
      if (!dismissed) {
        const timer = setTimeout(() => setAskPrompt(true), 1800);
        return () => clearTimeout(timer);
      }
    }
  }, []);

  // Poll in-app notifications & show toast + device notification for new items
  useEffect(() => {
    let active = true;

    const checkNotifications = async () => {
      try {
        const res = await fetch("/api/notifications", { cache: "no-store" });
        if (!res.ok || !active) return;
        const data = await res.json();
        const items = (data.items || []) as LiveNotif[];

        if (!initializedRef.current) {
          for (const item of items) seenIdsRef.current.add(item.id);
          initializedRef.current = true;
          return;
        }

        const newestUnread = items.find(
          (item) => item.is_read === 0 && !seenIdsRef.current.has(item.id)
        );
        for (const item of items) seenIdsRef.current.add(item.id);

        if (newestUnread && active) {
          setToast(newestUnread);
          setTimeout(() => setToast((curr) => (curr?.id === newestUnread.id ? null : curr)), 8000);

          if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
            const title = pickText(lang, newestUnread.title_bn, newestUnread.title_en);
            const body = pickText(lang, newestUnread.message_bn, newestUnread.message_en);
            if ("serviceWorker" in navigator) {
              const reg = await navigator.serviceWorker.getRegistration();
              if (reg) {
                reg.showNotification(title, {
                  body,
                  icon: "/icons/icon-192.png",
                  badge: "/icons/icon-192.png",
                  data: { url: newestUnread.link_url || "/news" },
                });
              } else {
                new Notification(title, { body, icon: "/icons/icon-192.png" });
              }
            } else {
              new Notification(title, { body, icon: "/icons/icon-192.png" });
            }
          }
        }
      } catch {
        // silent when offline or unauthenticated
      }
    };

    checkNotifications();
    const interval = setInterval(checkNotifications, 25000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [lang]);

  const handleEnableNotifications = async () => {
    setAskPrompt(false);
    sessionStorage.setItem("sks_notif_prompt_dismissed", "1");
    if (typeof window === "undefined" || !("Notification" in window)) return;
    try {
      await Notification.requestPermission();
      if ("serviceWorker" in navigator) {
        await navigator.serviceWorker.register("/sw.js");
      }
    } catch {
      // ignore permission errors
    }
  };

  const handleDismissPrompt = () => {
    setAskPrompt(false);
    sessionStorage.setItem("sks_notif_prompt_dismissed", "1");
  };

  return (
    <>
      {askPrompt && (
        <div className="fixed top-20 left-4 right-4 z-50 mx-auto max-w-md rounded-xl border border-[#14452f]/25 bg-white p-4 shadow-lg no-print">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#eaf2ed] text-[#14452f]">
                <Bell className="h-4 w-4" />
              </div>
              <div>
                <div className="text-sm font-bold text-[#14271e]">
                  {lang === "bn" ? "নোটিফিকেশন চালু করুন" : "Allow Notifications"}
                </div>
                <p className="mt-0.5 text-xs text-[#5b665f]">
                  {lang === "bn"
                    ? "নতুন নোটিশ ও গুরুত্বপূর্ণ ঘোষণা সাথে সাথে পেতে ডিভাইস নোটিফিকেশনের অনুমতি দিন।"
                    : "Allow device notifications to receive new official notices and updates instantly."}
                </p>
                <div className="mt-2.5 flex gap-2">
                  <button
                    type="button"
                    onClick={handleEnableNotifications}
                    className="btn-primary px-3 py-1.5 text-xs cursor-pointer"
                  >
                    {lang === "bn" ? "অনুমতি দিন" : "Allow"}
                  </button>
                  <button
                    type="button"
                    onClick={handleDismissPrompt}
                    className="btn-outline px-3 py-1.5 text-xs cursor-pointer"
                  >
                    {lang === "bn" ? "পরে" : "Later"}
                  </button>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={handleDismissPrompt}
              aria-label="Close"
              className="text-[#6b766f] hover:text-[#1b241f] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-20 left-4 right-4 z-50 mx-auto max-w-md rounded-xl border border-[#14452f] bg-[#14452f] p-4 text-white shadow-xl no-print">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <Bell className="mt-0.5 h-4 w-4 shrink-0 text-[#a7d7bc]" />
              <div className="min-w-0">
                <div className="text-xs font-bold truncate">
                  {pickText(lang, toast.title_bn, toast.title_en)}
                </div>
                <p className="mt-0.5 text-[11px] text-[#dcebe2] line-clamp-2">
                  {pickText(lang, toast.message_bn, toast.message_en)}
                </p>
                {toast.link_url && (
                  <Link
                    href={toast.link_url}
                    onClick={() => setToast(null)}
                    className="mt-1.5 inline-block text-[11px] font-semibold underline text-white"
                  >
                    {lang === "bn" ? "বিস্তারিত দেখুন →" : "View notice →"}
                  </Link>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Dismiss notification"
              className="text-[#c7ddd0] hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}

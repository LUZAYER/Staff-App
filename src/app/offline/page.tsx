"use client";

import { WifiOff, RefreshCw } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";

export default function OfflinePage() {
  const { lang } = useLanguage();
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f7f8f6] px-4">
      <div className="card-surface max-w-md w-full p-8 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#eaf2ed] text-[#14452f]">
          <WifiOff className="h-7 w-7" />
        </div>
        <h1 className="mt-4 text-xl font-bold text-[#14271e]">
          {lang === "bn" ? "আপনি এখন অফলাইনে আছেন" : "You are currently offline"}
        </h1>
        <p className="mt-2 text-sm text-[#5b665f]">
          {lang === "bn"
            ? "স্টাফ কল্যাণ সমিতির সর্বশেষ তথ্য দেখতে অনুগ্রহ করে ইন্টারনেট সংযোগ পরীক্ষা করুন।"
            : "Please check your internet connection to view the latest updates from Staff Kollan Shomiti."}
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="btn-primary mt-6 inline-flex items-center gap-2 px-5 py-2.5 text-sm cursor-pointer"
        >
          <RefreshCw className="h-4 w-4" />
          {lang === "bn" ? "পুনরায় চেষ্টা করুন" : "Try Again"}
        </button>
      </div>
    </div>
  );
}

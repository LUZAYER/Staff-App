"use client";

import { useState } from "react";
import { Share2, Check, Copy } from "lucide-react";
import { useLanguage } from "./LanguageProvider";

export function ShareButtons({
  title,
  path,
}: {
  title: string;
  path: string;
}) {
  const { dict } = useLanguage();
  const [copied, setCopied] = useState(false);

  const getFullUrl = () => {
    if (typeof window !== "undefined") {
      return `${window.location.origin}${path}`;
    }
    return path;
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(getFullUrl());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback ignored
    }
  };

  const handleWhatsApp = () => {
    const url = encodeURIComponent(`${title}\n${getFullUrl()}`);
    window.open(`https://wa.me/?text=${url}`, "_blank", "noopener,noreferrer");
  };

  const handleFacebook = () => {
    const url = encodeURIComponent(getFullUrl());
    window.open(
      `https://www.facebook.com/sharer/sharer.php?u=${url}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#5b665f]">
        <Share2 className="h-3.5 w-3.5" />
        {dict.common.share}:
      </span>
      <button
        type="button"
        onClick={handleWhatsApp}
        className="rounded-md border border-[#dfe4de] bg-white px-2.5 py-1 text-xs font-medium text-[#15803d] hover:bg-emerald-50 cursor-pointer"
      >
        {dict.news.shareWhatsApp}
      </button>
      <button
        type="button"
        onClick={handleFacebook}
        className="rounded-md border border-[#dfe4de] bg-white px-2.5 py-1 text-xs font-medium text-[#1b365d] hover:bg-[#edf1f7] cursor-pointer"
      >
        {dict.news.shareFacebook}
      </button>
      <button
        type="button"
        onClick={handleCopy}
        className="inline-flex items-center gap-1 rounded-md border border-[#dfe4de] bg-white px-2.5 py-1 text-xs font-medium text-[#37423c] hover:bg-[#f1f4f0] cursor-pointer"
      >
        {copied ? (
          <>
            <Check className="h-3 w-3 text-emerald-700" />
            <span>{dict.common.linkCopied}</span>
          </>
        ) : (
          <>
            <Copy className="h-3 w-3" />
            <span>{dict.common.copyLink}</span>
          </>
        )}
      </button>
    </div>
  );
}

"use client";

import React, { createContext, useContext, useState } from "react";
import { useRouter } from "next/navigation";
import { getDictionary, type Dictionary } from "@/lib/i18n";
import type { Lang } from "@/lib/utils";

interface LanguageContextValue {
  lang: Lang;
  dict: Dictionary;
  setLang: (next: Lang) => Promise<void>;
  toggleLang: () => Promise<void>;
  switching: boolean;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({
  initialLang,
  children,
}: {
  initialLang: Lang;
  children: React.ReactNode;
}) {
  const [lang, setLangState] = useState<Lang>(initialLang);
  const [switching, setSwitching] = useState(false);
  const router = useRouter();

  const setLang = async (next: Lang) => {
    if (next === lang) return;
    setSwitching(true);
    const label = next === "bn" ? "বাংলায় পরিবর্তন হচ্ছে" : "Switching to English";
    window.dispatchEvent(
      new CustomEvent("sks:loading", { detail: { active: true, label } })
    );
    try {
      setLangState(next);
      document.documentElement.lang = next;
      await fetch("/api/lang", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lang: next }),
      });
      router.refresh();
      await new Promise((r) => setTimeout(r, 420));
    } finally {
      window.dispatchEvent(
        new CustomEvent("sks:loading", { detail: { active: false } })
      );
      setSwitching(false);
    }
  };

  const toggleLang = async () => setLang(lang === "bn" ? "en" : "bn");

  return (
    <LanguageContext.Provider
      value={{
        lang,
        dict: getDictionary(lang),
        setLang,
        toggleLang,
        switching,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error("useLanguage must be used within LanguageProvider");
  }
  return ctx;
}

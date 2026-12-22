import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export type Lang = "bn" | "en";

const BN_DIGITS = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];

export function toBnDigits(input: string | number): string {
  return String(input).replace(/\d/g, (d) => BN_DIGITS[Number(d)] ?? d);
}

export function formatNumber(value: number, lang: Lang = "bn"): string {
  const formatted = new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 2,
  }).format(value);
  return lang === "bn" ? toBnDigits(formatted) : formatted;
}

export function formatCurrency(amount: number, lang: Lang = "bn"): string {
  const abs = Math.abs(amount);
  const formatted = new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(abs);
  const numStr = lang === "bn" ? toBnDigits(formatted) : formatted;
  return amount < 0 ? `-৳${numStr}` : `৳${numStr}`;
}

export function formatDate(
  dateStr: string | null | undefined,
  lang: Lang = "bn",
  options?: Intl.DateTimeFormatOptions
): string {
  if (!dateStr) return "—";
  const d = new Date(dateStr.includes("T") ? dateStr : `${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  const locale = lang === "bn" ? "bn-BD" : "en-GB";
  return d.toLocaleDateString(
    locale,
    options ?? { day: "numeric", month: "long", year: "numeric" }
  );
}

export function formatDateTime(
  dateStr: string | null | undefined,
  lang: Lang = "bn"
): string {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  const locale = lang === "bn" ? "bn-BD" : "en-GB";
  return d.toLocaleString(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function slugify(text: string): string {
  const cleaned = text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned || `post-${Date.now()}`;
}

export function csvEscape(value: unknown): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function pickText(
  lang: Lang,
  bn: string | null | undefined,
  en: string | null | undefined,
  fallback = ""
): string {
  if (lang === "bn") {
    return (bn && bn.trim()) || (en && en.trim()) || fallback;
  }
  return (en && en.trim()) || (bn && bn.trim()) || fallback;
}

export function generateRefCode(prefix: string): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const rand = Math.random().toString(36).substring(2, 7).toUpperCase();
  return `${prefix}-${y}${m}${d}-${rand}`;
}

export function isSafeHttpUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  if (url.startsWith("/") && !url.startsWith("//")) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { ShieldCheck } from "lucide-react";

/**
 * Unique branded section-transition loader:
 * - Slim top emerald progress bar
 * - Soft frosted shield emblem overlay while data loads between sections
 */
export function NavigationLoader() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [active, setActive] = useState(false);
  const [progress, setProgress] = useState(0);
  const [label, setLabel] = useState<string>("লোড হচ্ছে");

  useEffect(() => {
    if (active) {
      setProgress(100);
      const doneTimer = setTimeout(() => {
        setActive(false);
        setProgress(0);
        setLabel("লোড হচ্ছে");
      }, 240);
      return () => clearTimeout(doneTimer);
    }
  }, [pathname, searchParams]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let trickleTimer: ReturnType<typeof setInterval> | null = null;
    let safetyTimer: ReturnType<typeof setTimeout> | null = null;

    const stopLoading = () => {
      setProgress(100);
      if (trickleTimer) clearInterval(trickleTimer);
      if (safetyTimer) clearTimeout(safetyTimer);
      setTimeout(() => {
        setActive(false);
        setProgress(0);
        setLabel("লোড হচ্ছে");
      }, 220);
    };

    const startLoading = (customLabel?: string) => {
      setLabel(customLabel || "লোড হচ্ছে");
      setActive(true);
      setProgress(22);
      if (trickleTimer) clearInterval(trickleTimer);
      trickleTimer = setInterval(() => {
        setProgress((prev) => (prev < 88 ? prev + Math.max(2, (90 - prev) * 0.14) : prev));
      }, 160);
      if (safetyTimer) clearTimeout(safetyTimer);
      safetyTimer = setTimeout(() => {
        setActive(false);
        setProgress(0);
        setLabel("লোড হচ্ছে");
      }, 7000);
    };

    const handleCustomLoading = (e: Event) => {
      const detail = (e as CustomEvent<{ active?: boolean; label?: string }>).detail;
      if (detail?.active) {
        startLoading(detail.label);
      } else {
        stopLoading();
      }
    };

    const handleClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        return;
      }
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest("a") as HTMLAnchorElement | null;
      if (!anchor) return;
      const href = anchor.getAttribute("href");
      if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) {
        return;
      }
      if (anchor.target && anchor.target !== "_self") return;
      if (anchor.hasAttribute("download")) return;

      try {
        const nextUrl = new URL(anchor.href, window.location.href);
        if (nextUrl.origin !== window.location.origin) return;
        const currentFull = `${window.location.pathname}${window.location.search}`;
        const nextFull = `${nextUrl.pathname}${nextUrl.search}`;
        if (nextFull === currentFull) return;
        startLoading();
      } catch {
        // ignore invalid URLs
      }
    };

    document.addEventListener("click", handleClick, true);
    window.addEventListener("sks:loading", handleCustomLoading);
    return () => {
      document.removeEventListener("click", handleClick, true);
      window.removeEventListener("sks:loading", handleCustomLoading);
      if (trickleTimer) clearInterval(trickleTimer);
      if (safetyTimer) clearTimeout(safetyTimer);
    };
  }, []);

  if (!active && progress === 0) return null;

  return (
    <>
      {/* Top Progress Bar */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-[3.5px] bg-transparent no-print"
      >
        <div
          className="h-full bg-gradient-to-r from-[#14452f] via-[#2d8a60] to-[#14452f] shadow-[0_0_8px_rgba(20,69,47,0.5)] transition-all duration-200 ease-out"
          style={{ width: `${progress}%`, opacity: active ? 1 : 0 }}
        />
      </div>

      {/* Centered Branded Section Transition Screen */}
      {active && (
        <div
          aria-live="polite"
          className="fixed inset-0 z-[95] flex items-center justify-center bg-black/20 backdrop-blur-[2px] no-print"
        >
          <div className="card-surface flex flex-col items-center gap-3.5 px-9 py-7 shadow-xl">
            <div className="relative flex h-16 w-16 items-center justify-center">
              <div className="absolute inset-0 rounded-full border-[3px] border-[#dfe4de] border-t-[#14452f] border-r-[#2d8a60] animate-spin" />
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#eaf2ed] text-[#14452f]">
                <ShieldCheck className="h-6 w-6 animate-pulse" />
              </div>
            </div>
            <div className="text-center">
              <div className="text-base font-bold text-[#14271e]">
                স্টাফ কল্যাণ সমিতি
              </div>
              <div className="mt-1 flex items-center justify-center gap-1.5 text-sm font-medium text-[#5b665f]">
                <span>{label}</span>
                <span className="inline-flex gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#14452f] animate-bounce [animation-delay:0ms]" />
                  <span className="h-1.5 w-1.5 rounded-full bg-[#14452f] animate-bounce [animation-delay:150ms]" />
                  <span className="h-1.5 w-1.5 rounded-full bg-[#14452f] animate-bounce [animation-delay:300ms]" />
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

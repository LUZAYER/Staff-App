"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/**
 * Smooth institutional top progress bar for route transitions.
 * Triggers immediately on any internal link click and completes smoothly
 * when the new pathname/searchParams commit.
 */
export function NavigationLoader() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [active, setActive] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    // Route finished loading
    if (active) {
      setProgress(100);
      const doneTimer = setTimeout(() => {
        setActive(false);
        setProgress(0);
      }, 220);
      return () => clearTimeout(doneTimer);
    }
  }, [pathname, searchParams]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let trickleTimer: ReturnType<typeof setInterval> | null = null;
    let safetyTimer: ReturnType<typeof setTimeout> | null = null;

    const startLoading = () => {
      setActive(true);
      setProgress(18);
      if (trickleTimer) clearInterval(trickleTimer);
      trickleTimer = setInterval(() => {
        setProgress((prev) => (prev < 88 ? prev + Math.max(2, (90 - prev) * 0.14) : prev));
      }, 180);
      if (safetyTimer) clearTimeout(safetyTimer);
      safetyTimer = setTimeout(() => {
        setActive(false);
        setProgress(0);
      }, 8000);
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
    return () => {
      document.removeEventListener("click", handleClick, true);
      if (trickleTimer) clearInterval(trickleTimer);
      if (safetyTimer) clearTimeout(safetyTimer);
    };
  }, []);

  if (!active && progress === 0) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-[3px] bg-transparent no-print"
    >
      <div
        className="h-full bg-gradient-to-r from-[#14452f] via-[#2d8a60] to-[#14452f] shadow-[0_0_8px_rgba(20,69,47,0.5)] transition-all duration-200 ease-out"
        style={{ width: `${progress}%`, opacity: active ? 1 : 0 }}
      />
    </div>
  );
}

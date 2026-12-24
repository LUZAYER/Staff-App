"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

export const SESSION_ALIVE_KEY = "sks_session_alive";
const INACTIVITY_TIMEOUT_MS = 60 * 1000; // 1 minute

export function markSessionAlive() {
  try {
    sessionStorage.setItem(SESSION_ALIVE_KEY, "1");
  } catch {
    // ignore storage errors
  }
}

export function clearSessionAlive() {
  try {
    sessionStorage.removeItem(SESSION_ALIVE_KEY);
  } catch {
    // ignore storage errors
  }
}

/**
 * Ensures the user is logged out:
 * 1. Every time the app / tab / WebView is closed (`sessionStorage` wiped).
 * 2. After 1 minute (60s) of inactivity — logs out and navigates to `/login`.
 */
export function SessionGuard({ redirectTo = "/login" }: { redirectTo?: string }) {
  const router = useRouter();
  const loggingOutRef = useRef(false);
  const lastActivityRef = useRef<number>(Date.now());

  useEffect(() => {
    const forceLogout = (target: string) => {
      if (loggingOutRef.current) return;
      loggingOutRef.current = true;
      clearSessionAlive();
      fetch("/api/auth/logout", { method: "POST" })
        .catch(() => {})
        .finally(() => {
          router.replace(target);
          router.refresh();
        });
    };

    // 1. Logout if app was closed and reopened
    let alive = false;
    try {
      alive = sessionStorage.getItem(SESSION_ALIVE_KEY) === "1";
    } catch {
      alive = false;
    }

    if (!alive) {
      forceLogout(redirectTo);
      return;
    }

    // 2. Logout after 1 minute of inactivity and return to default login page
    lastActivityRef.current = Date.now();

    const markActive = () => {
      lastActivityRef.current = Date.now();
    };

    const events: Array<keyof WindowEventMap> = [
      "pointerdown",
      "mousedown",
      "mousemove",
      "keydown",
      "scroll",
      "touchstart",
      "click",
      "focus",
    ];

    events.forEach((evt) =>
      window.addEventListener(evt, markActive, { passive: true })
    );

    const checkIdle = () => {
      if (Date.now() - lastActivityRef.current >= INACTIVITY_TIMEOUT_MS) {
        forceLogout("/login");
      }
    };

    const interval = window.setInterval(checkIdle, 2000);
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        checkIdle();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
      events.forEach((evt) => window.removeEventListener(evt, markActive));
    };
  }, [redirectTo, router]);

  return null;
}

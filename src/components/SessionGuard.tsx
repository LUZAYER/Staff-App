"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export const SESSION_ALIVE_KEY = "sks_session_alive";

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
 * Ensures the user is logged out every time the app / tab / WebView is closed.
 * `sessionStorage` is wiped when the app closes even on mobile browsers/WebViews
 * that otherwise retain session cookies across restores.
 */
export function SessionGuard({ redirectTo = "/login" }: { redirectTo?: string }) {
  const router = useRouter();

  useEffect(() => {
    let alive = false;
    try {
      alive = sessionStorage.getItem(SESSION_ALIVE_KEY) === "1";
    } catch {
      alive = false;
    }

    if (!alive) {
      fetch("/api/auth/logout", { method: "POST" })
        .catch(() => {})
        .finally(() => {
          router.replace(redirectTo);
          router.refresh();
        });
    }
  }, [redirectTo, router]);

  return null;
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  Globe,
  Menu,
  X,
  ShieldCheck,
  UserCircle,
  LayoutDashboard,
} from "lucide-react";
import { useLanguage } from "./LanguageProvider";
import { ThemeToggle } from "./ThemeProvider";
import type { AuthUser } from "@/lib/auth";
import { cn } from "@/lib/utils";

export function PublicHeader({ user }: { user: AuthUser | null }) {
  const { lang, dict, toggleLang, switching } = useLanguage();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { href: "/", label: dict.nav.home },
    { href: "/news", label: dict.nav.news },
    { href: "/notices", label: dict.nav.notices },
    { href: "/events", label: dict.nav.events },
    { href: "/committee", label: dict.nav.committee },
    { href: "/about", label: dict.nav.about },
    { href: "/contact", label: dict.nav.contact },
  ];

  const isStaffUser = user?.roles.some((r) =>
    ["super_admin", "admin", "committee_member", "accountant"].includes(r)
  );

  return (
    <header className="sticky top-0 z-40 border-b border-[#dfe4de] bg-white/95 backdrop-blur no-print">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-3 shrink-0">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#14452f] text-white shadow-sm">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <div className="text-[15px] font-bold text-[#14452f]">
              {dict.brandName}
            </div>
            <div className="hidden text-[11px] text-[#5b665f] sm:block">
              {dict.brandSubtitle}
            </div>
          </div>
        </Link>

        <nav className="hidden items-center gap-1 lg:flex">
          {navItems.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "rounded-md px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-[#eaf2ed] text-[#14452f]"
                    : "text-[#37423c] hover:bg-[#f1f4f0] hover:text-[#14452f]"
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <ThemeToggle />
          <button
            type="button"
            onClick={toggleLang}
            disabled={switching}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#dfe4de] bg-[#f7f8f6] px-2.5 py-1.5 text-xs font-semibold text-[#1b365d] hover:bg-[#edf1f7] transition-colors cursor-pointer"
            title={dict.lang.label}
          >
            <Globe className="h-3.5 w-3.5" />
            <span>{lang === "bn" ? "EN" : "বাংলা"}</span>
          </button>

          {user ? (
            <Link
              href={isStaffUser ? "/admin" : "/member"}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-md bg-[#14452f] px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-[#0e3322] transition-colors"
            >
              {isStaffUser ? (
                <LayoutDashboard className="h-4 w-4" />
              ) : (
                <UserCircle className="h-4 w-4" />
              )}
              <span>{isStaffUser ? dict.nav.adminPanel : dict.nav.memberPortal}</span>
            </Link>
          ) : (
            <div className="hidden sm:flex items-center gap-2">
              <Link
                href="/join"
                className="rounded-md border border-[#dfe4de] px-3 py-1.5 text-sm font-medium text-[#1b241f] hover:bg-[#f1f4f0]"
              >
                {dict.nav.join}
              </Link>
              <Link
                href="/login"
                className="rounded-md bg-[#14452f] px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-[#0e3322]"
              >
                {dict.nav.login}
              </Link>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="inline-flex items-center justify-center rounded-md p-2 text-[#37423c] hover:bg-[#f1f4f0] lg:hidden"
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-[#dfe4de] bg-white px-4 py-3 lg:hidden">
          <div className="flex flex-col gap-1">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-md px-3 py-2 text-sm font-medium text-[#2d3832] hover:bg-[#eaf2ed] hover:text-[#14452f]"
              >
                {item.label}
              </Link>
            ))}
            <div className="mt-2 flex gap-2 border-t border-[#dfe4de] pt-3">
              {user ? (
                <Link
                  href={isStaffUser ? "/admin" : "/member"}
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 rounded-md bg-[#14452f] py-2 text-center text-sm font-semibold text-white"
                >
                  {isStaffUser ? dict.nav.adminPanel : dict.nav.memberPortal}
                </Link>
              ) : (
                <>
                  <Link
                    href="/join"
                    onClick={() => setMobileOpen(false)}
                    className="flex-1 rounded-md border border-[#dfe4de] py-2 text-center text-sm font-medium text-[#1b241f]"
                  >
                    {dict.nav.join}
                  </Link>
                  <Link
                    href="/login"
                    onClick={() => setMobileOpen(false)}
                    className="flex-1 rounded-md bg-[#14452f] py-2 text-center text-sm font-semibold text-white"
                  >
                    {dict.nav.login}
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

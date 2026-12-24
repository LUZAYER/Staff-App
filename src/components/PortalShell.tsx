"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  Calendar,
  FileText,
  FolderLock,
  Globe,
  Handshake,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  Newspaper,
  Settings,
  ShieldAlert,
  ShieldCheck,
  UserCircle,
  Users,
  UsersRound,
  Wallet,
  X,
  BarChart3,
  CreditCard,
} from "lucide-react";
import { useLanguage } from "./LanguageProvider";
import { ThemeToggle } from "./ThemeProvider";
import { clearSessionAlive } from "./SessionGuard";
import type { AuthUser } from "@/lib/auth";
import { cn, pickText } from "@/lib/utils";

const ICONS = {
  dashboard: LayoutDashboard,
  users: Users,
  news: Newspaper,
  finance: Wallet,
  welfare: Handshake,
  events: Calendar,
  committee: UsersRound,
  documents: FolderLock,
  reports: BarChart3,
  audit: ShieldAlert,
  settings: Settings,
  profile: UserCircle,
  notifications: Bell,
  idCard: CreditCard,
  fileText: FileText,
};

export interface NavItem {
  href: string;
  label: string;
  icon: keyof typeof ICONS;
}

export function PortalShell({
  user,
  title,
  navItems,
  unreadCount = 0,
  children,
}: {
  user: AuthUser;
  title: string;
  navItems: NavItem[];
  unreadCount?: number;
  children: React.ReactNode;
}) {
  const { lang, dict, toggleLang } = useLanguage();
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [liveUnread, setLiveUnread] = useState(unreadCount);

  useEffect(() => {
    setLiveUnread(unreadCount);
  }, [unreadCount]);

  useEffect(() => {
    const onAllRead = () => setLiveUnread(0);
    window.addEventListener("sks:notifications-read", onAllRead);
    return () => window.removeEventListener("sks:notifications-read", onAllRead);
  }, []);

  const handleLogout = async () => {
    clearSessionAlive();
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const displayName = pickText(lang, user.fullNameBn, user.fullNameEn);

  const renderNav = (onNavigate?: () => void) => (
    <nav className="flex-1 space-y-1 px-3 py-4 overflow-y-auto">
      <Link
        href="/"
        onClick={onNavigate}
        className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium text-[#14452f] bg-[#eaf2ed]/70 hover:bg-[#eaf2ed] transition-colors mb-2"
      >
        <Home className="h-4 w-4 shrink-0" />
        <span className="truncate">{dict.nav.home}</span>
      </Link>
      {navItems.map((item) => {
        const Icon = ICONS[item.icon] || LayoutDashboard;
        const active =
          item.href === "/admin" || item.href === "/member"
            ? pathname === item.href
            : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={cn(
              "flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors",
              active
                ? "bg-[#14452f] text-white"
                : "text-[#2f3b34] hover:bg-[#eaf2ed] hover:text-[#14452f]"
            )}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span className="truncate">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen flex bg-[#f7f8f6]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col border-r border-[#dfe4de] bg-white no-print">
        <div className="flex h-16 items-center gap-2.5 border-b border-[#dfe4de] px-4">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#14452f] text-white">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div className="leading-tight">
              <div className="text-sm font-bold text-[#14452f]">
                {dict.brandName}
              </div>
              <div className="text-[11px] text-[#5b665f]">{title}</div>
            </div>
          </Link>
        </div>

        {renderNav()}

        <div className="border-t border-[#dfe4de] p-3">
          <div className="rounded-md bg-[#f7f8f6] px-3 py-2 text-xs mb-2">
            <div className="font-semibold text-[#1b241f] truncate">
              {displayName}
            </div>
            <div className="text-[11px] text-[#5b665f] truncate">{user.phone || user.email}</div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-2 rounded-md border border-[#dfe4de] bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            {dict.nav.logout}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden no-print">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 flex w-64 flex-col bg-white shadow-xl">
            <div className="flex h-16 items-center justify-between border-b border-[#dfe4de] px-4">
              <span className="text-sm font-bold text-[#14452f]">{title}</span>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="rounded p-1 text-[#37423c]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderNav(() => setSidebarOpen(false))}
            <div className="border-t border-[#dfe4de] p-3">
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center justify-center gap-2 rounded-md border border-[#dfe4de] px-3 py-2 text-xs font-semibold text-red-700"
              >
                <LogOut className="h-3.5 w-3.5" />
                {dict.nav.logout}
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[#dfe4de] bg-white px-4 sm:px-6 no-print">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-md p-2 text-[#37423c] hover:bg-[#f1f4f0] lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="text-base font-bold text-[#14271e] truncate">
              {title}
            </h1>
          </div>

          <div className="flex items-center gap-2.5">
            <ThemeToggle />
            <Link
              href="/news"
              className="hidden sm:inline-flex rounded-md border border-[#dfe4de] px-2.5 py-1.5 text-xs font-medium text-[#37423c] hover:bg-[#f1f4f0]"
            >
              {dict.nav.news}
            </Link>

            <button
              type="button"
              onClick={toggleLang}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#dfe4de] bg-[#f7f8f6] px-2.5 py-1.5 text-xs font-semibold text-[#1b365d] hover:bg-[#edf1f7] cursor-pointer"
            >
              <Globe className="h-3.5 w-3.5" />
              {lang === "bn" ? "EN" : "বাংলা"}
            </button>

            <Link
              href={pathname.startsWith("/admin") ? "/member/notifications" : "/member/notifications"}
              className="relative rounded-md border border-[#dfe4de] p-1.5 text-[#37423c] hover:bg-[#f1f4f0]"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {liveUnread > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#b91c1c] px-1 text-[10px] font-bold text-white">
                  {liveUnread}
                </span>
              )}
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 pb-24 sm:p-6 lg:p-8 lg:pb-8 min-w-0">{children}</main>
        <footer className="border-t border-[#dfe4de] px-4 py-3 text-center text-xs text-[#5b665f] mb-16 lg:mb-0 no-print">
          <a
            href="https://www.linkedin.com/in/luzayer"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold hover:text-[#14452f] hover:underline"
          >
            Developed by LUZAYER
          </a>
        </footer>

        {/* Native Mobile App Bottom Navigation Bar */}
        <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 overflow-hidden border-t border-[#dfe4de] bg-white/95 backdrop-blur lg:hidden no-print">
          {navItems.slice(0, 5).map((item) => {
            const Icon = ICONS[item.icon] || LayoutDashboard;
            const active =
              item.href === "/admin" || item.href === "/member"
                ? pathname === item.href
                : pathname.startsWith(item.href);
            return (
              <Link
                key={`bottom-${item.href}`}
                href={item.href}
                className={cn(
                  "min-w-0 overflow-hidden flex flex-col items-center justify-center gap-0.5 py-2 px-1 text-[10px] leading-tight font-semibold transition-colors",
                  active ? "text-[#14452f]" : "text-[#5b665f]"
                )}
              >
                <Icon className={cn("h-5 w-5 shrink-0", active && "stroke-[2.5]")} />
                <span className="w-full text-center truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}

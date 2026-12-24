import { ADMIN_ROLES, getLangFromCookie, getUnreadNotificationCount, requirePageRole } from "@/lib/auth";
import { getDictionary } from "@/lib/i18n";
import { PortalShell, type NavItem } from "@/components/PortalShell";
import { SessionGuard } from "@/components/SessionGuard";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requirePageRole(ADMIN_ROLES);
  const lang = await getLangFromCookie();
  const dict = getDictionary(lang);
  const unreadCount = await getUnreadNotificationCount(user.id);

  const navItems: NavItem[] = [
    { href: "/admin", label: dict.admin.overview, icon: "dashboard" },
    { href: "/admin/members", label: dict.admin.members, icon: "users" },
    { href: "/admin/finance", label: dict.admin.finance, icon: "finance" },
    { href: "/admin/loans", label: lang === "bn" ? "ঋণ ও কিস্তি" : "Loans & EMI", icon: "idCard" },
    { href: "/admin/news", label: dict.admin.news, icon: "news" },
    { href: "/admin/reports", label: dict.admin.reports, icon: "reports" },
    { href: "/admin/settings", label: dict.admin.settings, icon: "settings" },
  ];

  return (
    <PortalShell
      user={user}
      title={dict.admin.title}
      navItems={navItems}
      unreadCount={unreadCount}
    >
      <SessionGuard redirectTo="/admin-login" />
      {children}
    </PortalShell>
  );
}

import { ensureBootstrapped } from "@/lib/bootstrap";
import { getDb } from "@/lib/db";
import { ADMIN_ROLES, getLangFromCookie, requirePageRole } from "@/lib/auth";
import { getDictionary } from "@/lib/i18n";
import { PortalShell, type NavItem } from "@/components/PortalShell";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  ensureBootstrapped();
  const user = await requirePageRole(ADMIN_ROLES);
  const lang = await getLangFromCookie();
  const dict = getDictionary(lang);

  const unreadCount = (
    getDb()
      .prepare(
        `SELECT COUNT(*) AS cnt FROM notification_recipients WHERE user_id = ? AND is_read = 0`
      )
      .get(user.id) as { cnt: number }
  ).cnt;

  const navItems: NavItem[] = [
    { href: "/admin", label: dict.admin.overview, icon: "dashboard" },
    { href: "/admin/members", label: dict.admin.members, icon: "users" },
    { href: "/admin/news", label: dict.admin.news, icon: "news" },
    { href: "/admin/finance", label: dict.admin.finance, icon: "finance" },
    { href: "/admin/welfare", label: dict.admin.welfare, icon: "welfare" },
    { href: "/admin/events", label: dict.admin.events, icon: "events" },
    { href: "/admin/committee", label: dict.admin.committee, icon: "committee" },
    { href: "/admin/documents", label: dict.admin.documents, icon: "documents" },
    { href: "/admin/reports", label: dict.admin.reports, icon: "reports" },
    { href: "/admin/audit-logs", label: dict.admin.auditLogs, icon: "audit" },
    { href: "/admin/settings", label: dict.admin.settings, icon: "settings" },
  ];

  return (
    <PortalShell
      user={user}
      title={dict.admin.title}
      navItems={navItems}
      unreadCount={unreadCount}
    >
      {children}
    </PortalShell>
  );
}

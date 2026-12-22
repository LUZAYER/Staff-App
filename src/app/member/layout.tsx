import { ensureBootstrapped } from "@/lib/bootstrap";
import { getDb } from "@/lib/db";
import { getLangFromCookie, requirePageAuth } from "@/lib/auth";
import { getDictionary } from "@/lib/i18n";
import { PortalShell, type NavItem } from "@/components/PortalShell";

export default async function MemberLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  ensureBootstrapped();
  const user = await requirePageAuth();
  const lang = await getLangFromCookie();
  const dict = getDictionary(lang);

  const unreadCount = (
    getDb()
      .prepare(
        `SELECT COUNT(*) AS cnt FROM notification_recipients WHERE user_id = ? AND is_read = 0`
      )
      .get(user.id) as { cnt: number }
  ).cnt;

  const isAdminUser = user.roles.some((r) =>
    ["super_admin", "admin", "committee_member", "accountant"].includes(r)
  );

  const navItems: NavItem[] = [
    { href: "/member", label: dict.member.overview, icon: "dashboard" },
    { href: "/member/finance", label: dict.member.myTransactions, icon: "finance" },
    { href: "/member/welfare", label: dict.member.myWelfare, icon: "welfare" },
    { href: "/member/documents", label: dict.member.myDocuments, icon: "documents" },
    { href: "/member/notifications", label: dict.member.myNotifications, icon: "notifications" },
    { href: "/member/profile", label: dict.member.myProfile, icon: "profile" },
  ];

  if (isAdminUser) {
    navItems.push({ href: "/admin", label: dict.nav.adminPanel, icon: "settings" });
  }

  return (
    <PortalShell
      user={user}
      title={dict.nav.memberPortal}
      navItems={navItems}
      unreadCount={unreadCount}
    >
      {children}
    </PortalShell>
  );
}

import { getLangFromCookie, getUnreadNotificationCount, requirePageAuth } from "@/lib/auth";
import { getDictionary } from "@/lib/i18n";
import { PortalShell, type NavItem } from "@/components/PortalShell";
import { SessionGuard } from "@/components/SessionGuard";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function MemberLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requirePageAuth();
  const lang = await getLangFromCookie();
  const dict = getDictionary(lang);
  const unreadCount = await getUnreadNotificationCount(user.id);

  const isAdminUser = user.roles.some((r) =>
    ["super_admin", "admin", "committee_member", "accountant"].includes(r)
  );

  const navItems: NavItem[] = [
    { href: "/member", label: dict.member.overview, icon: "dashboard" },
    { href: "/member/members", label: lang === "bn" ? "সদস্য তালিকা" : "Members", icon: "users" },
    { href: "/member/finance", label: dict.member.myTransactions, icon: "finance" },
    { href: "/member/loans", label: lang === "bn" ? "ঋণ ও কিস্তি" : "Loans & EMI", icon: "idCard" },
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
      <SessionGuard redirectTo="/login" />
      {children}
    </PortalShell>
  );
}

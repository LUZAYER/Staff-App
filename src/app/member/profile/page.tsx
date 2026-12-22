import { getDb } from "@/lib/db";
import { getLangFromCookie, requirePageAuth } from "@/lib/auth";
import { getDictionary } from "@/lib/i18n";
import { ProfileClient } from "@/components/ProfileClient";

export default async function MemberProfilePage() {
  const user = await requirePageAuth();
  const lang = await getLangFromCookie();
  const dict = getDictionary(lang);

  const memberRow = user.memberId
    ? (getDb()
        .prepare(
          `SELECT m.*, d.name_bn AS department_name_bn, d.name_en AS department_name_en
           FROM members m
           LEFT JOIN departments d ON d.id = m.department_id
           WHERE m.id = ?`
        )
        .get(user.memberId) as Record<string, string | null> | undefined)
    : undefined;

  const member = memberRow ? Object.assign({}, memberRow) : null;

  return (
    <div className="space-y-6 max-w-4xl">
      <h2 className="text-xl font-bold text-[#14271e]">
        {dict.member.myProfile}
      </h2>
      <ProfileClient user={user} member={member} />
    </div>
  );
}

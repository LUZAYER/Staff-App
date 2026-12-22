import { getSupabaseAdmin } from "@/lib/supabase";
import { getLangFromCookie, requirePageAuth } from "@/lib/auth";
import { getDictionary } from "@/lib/i18n";
import { ProfileClient } from "@/components/ProfileClient";

export default async function MemberProfilePage() {
  const user = await requirePageAuth();
  const lang = await getLangFromCookie();
  const dict = getDictionary(lang);

  let member: Record<string, string | null> | null = null;
  if (user.memberId) {
    const { data } = await getSupabaseAdmin()
      .from("members")
      .select("*, departments(name_bn, name_en)")
      .eq("id", user.memberId)
      .maybeSingle();
    if (data) {
      const dept = Array.isArray(data.departments) ? data.departments[0] : data.departments;
      member = {
        membership_id: data.membership_id ?? null,
        designation_bn: data.designation_bn ?? null,
        designation_en: data.designation_en ?? null,
        department_name_bn: dept?.name_bn ?? null,
        department_name_en: dept?.name_en ?? null,
        phone: data.phone ?? null,
        joining_date: data.joining_date ?? null,
        photo_url: data.photo_url ?? null,
      };
    }
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <h2 className="text-xl font-bold text-[#14271e]">{dict.member.myProfile}</h2>
      <ProfileClient user={user} member={member} />
    </div>
  );
}

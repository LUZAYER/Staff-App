import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { requireApiAuth } from "@/lib/auth";

export async function GET() {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;

  const sb = getSupabaseAdmin();

  // Fetch user IDs that hold admin/super_admin/accountant roles
  const { data: roleRows } = await sb
    .from("user_roles")
    .select("user_id, roles!inner(name)")
    .in("roles.name", ["super_admin", "admin", "accountant"]);

  const roleMap = new Map<number, string>();
  for (const r of roleRows || []) {
    const uid = Number(r.user_id);
    const roleObj = Array.isArray(r.roles) ? r.roles[0] : r.roles;
    const rName = roleObj?.name || "admin";
    const existing = roleMap.get(uid);
    if (
      !existing ||
      rName === "super_admin" ||
      (rName === "admin" && existing === "accountant")
    ) {
      roleMap.set(uid, rName);
    }
  }

  const adminUserIds = Array.from(roleMap.keys());
  if (adminUserIds.length === 0) {
    return NextResponse.json({ items: [] });
  }

  const { data: members } = await sb
    .from("members")
    .select("id, user_id, membership_id, full_name_bn, full_name_en, phone, designation_bn, designation_en, photo_url")
    .in("user_id", adminUserIds)
    .is("deleted_at", null)
    .order("id", { ascending: true });

  const items = (members || []).map((m) => ({
    id: Number(m.id),
    membership_id: m.membership_id,
    full_name_bn: m.full_name_bn,
    full_name_en: m.full_name_en,
    phone: m.phone,
    designation_bn: m.designation_bn,
    designation_en: m.designation_en,
    photo_url: m.photo_url,
    role: roleMap.get(Number(m.user_id)) || "admin",
  }));

  return NextResponse.json({ items });
}

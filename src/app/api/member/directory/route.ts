import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { requireApiAuth } from "@/lib/auth";

/**
 * Authenticated member directory — exposes ONLY safe public profile fields
 * of active members (never nominee, emergency contact, private notes, or finances).
 */
export async function GET(req: NextRequest) {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;

  const q = (new URL(req.url).searchParams.get("q") || "").trim();
  const sb = getSupabaseAdmin();

  let query = sb
    .from("members")
    .select(
      "id, membership_id, full_name_bn, full_name_en, designation_bn, designation_en, workplace, phone, joining_date, membership_category, status, photo_url, departments(name_bn, name_en)"
    )
    .is("deleted_at", null)
    .eq("status", "active");

  if (q) {
    query = query.or(
      `full_name_bn.ilike.%${q}%,full_name_en.ilike.%${q}%,membership_id.ilike.%${q}%,phone.ilike.%${q}%`
    );
  }

  const { data } = await query.order("membership_id", { ascending: true });

  const items = (data || []).map((m) => {
    const dept = Array.isArray(m.departments) ? m.departments[0] : m.departments;
    return {
      id: m.id,
      membership_id: m.membership_id,
      full_name_bn: m.full_name_bn,
      full_name_en: m.full_name_en,
      designation_bn: m.designation_bn,
      designation_en: m.designation_en,
      department_name_bn: dept?.name_bn ?? null,
      department_name_en: dept?.name_en ?? null,
      workplace: m.workplace,
      phone: m.phone,
      joining_date: m.joining_date,
      membership_category: m.membership_category,
      photo_url: m.photo_url,
    };
  });

  return NextResponse.json({ items });
}

import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { requireApiAuth } from "@/lib/auth";

/**
 * Returns a member's safe profile along with their complete monthly deposit
 * history (paid & missing/pending deposits).
 */
export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;

  const memberId = Number((await context.params).id);
  const sb = getSupabaseAdmin();

  const [{ data: member }, { data: deposits }] = await Promise.all([
    sb
      .from("members")
      .select("id, membership_id, full_name_bn, full_name_en, designation_bn, designation_en, phone, joining_date, photo_url, status")
      .eq("id", memberId)
      .is("deleted_at", null)
      .maybeSingle(),
    sb
      .from("member_contributions")
      .select("id, period_month, amount, status, paid_at, notes")
      .eq("member_id", memberId)
      .order("period_month", { ascending: false }),
  ]);

  if (!member) {
    return NextResponse.json({ error: "Member not found." }, { status: 404 });
  }

  const rows = (deposits || []).map((d) => ({
    ...d,
    amount: Number(d.amount),
  }));
  const paid = rows.filter((d) => d.status === "paid");
  const missing = rows.filter((d) => d.status === "pending");

  return NextResponse.json({
    member,
    paid,
    missing,
    totalPaid: paid.reduce((s, d) => s + d.amount, 0),
    totalMissing: missing.reduce((s, d) => s + d.amount, 0),
  });
}

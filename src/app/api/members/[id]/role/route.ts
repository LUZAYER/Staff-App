import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase";
import { logAudit, requireApiRole } from "@/lib/auth";

const roleSchema = z.object({
  role: z.enum(["super_admin", "admin", "committee_member", "accountant", "member"]),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiRole(["super_admin", "admin"]);
  if (auth.error) return auth.error;

  const memberId = Number((await context.params).id);
  const body = await req.json();
  const parsed = roleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid role specified." }, { status: 400 });
  }

  const targetRole = parsed.data.role;

  // Only super_admin can assign or modify super_admin role
  if (targetRole === "super_admin" && !auth.user.roles.includes("super_admin")) {
    return NextResponse.json(
      { error: "Only Super Admin can grant Super Admin privileges." },
      { status: 403 }
    );
  }

  const sb = getSupabaseAdmin();
  const { data: member } = await sb
    .from("members")
    .select("id, user_id, full_name_en, phone")
    .eq("id", memberId)
    .is("deleted_at", null)
    .maybeSingle();

  if (!member) {
    return NextResponse.json({ error: "Member not found." }, { status: 404 });
  }
  if (!member.user_id) {
    return NextResponse.json(
      { error: "This member does not have a login account yet. Have them register with their phone number first." },
      { status: 400 }
    );
  }

  const { data: roleRow } = await sb
    .from("roles")
    .select("id")
    .eq("name", targetRole)
    .maybeSingle();

  if (!roleRow) {
    return NextResponse.json({ error: "Role not found in system." }, { status: 404 });
  }

  // Replace user's role cleanly (prevent removing own super_admin accidentally)
  if (Number(member.user_id) === auth.user.id && targetRole !== "super_admin" && auth.user.roles.includes("super_admin")) {
    return NextResponse.json(
      { error: "You cannot demote your own Super Admin account." },
      { status: 400 }
    );
  }

  await sb.from("user_roles").delete().eq("user_id", member.user_id);
  await sb.from("user_roles").insert({ user_id: member.user_id, role_id: roleRow.id });

  await logAudit({
    actor: auth.user,
    action: "USER_ROLE_UPDATED",
    entityType: "user",
    entityId: member.user_id,
    details: { memberId, phone: member.phone, newRole: targetRole },
  });

  return NextResponse.json({ ok: true, role: targetRole });
}

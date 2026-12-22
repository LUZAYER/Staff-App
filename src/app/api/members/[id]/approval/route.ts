import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase";
import { createNotification, logAudit, requireApiRole } from "@/lib/auth";

const approvalSchema = z.object({
  decision: z.enum(["approve", "reject"]),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiRole(["super_admin", "admin"]);
  if (auth.error) return auth.error;

  const memberId = Number((await context.params).id);
  const body = await req.json();
  const parsed = approvalSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid decision." }, { status: 400 });
  }

  const sb = getSupabaseAdmin();
  const { data: member } = await sb
    .from("members")
    .select("id, user_id, phone, full_name_bn, full_name_en, membership_id")
    .eq("id", memberId)
    .is("deleted_at", null)
    .maybeSingle();

  if (!member || !member.user_id) {
    return NextResponse.json({ error: "Member account not found." }, { status: 404 });
  }

  const isApprove = parsed.data.decision === "approve";
  const nextUserStatus = isApprove ? "active" : "suspended";
  const nextMemberStatus = isApprove ? "active" : "suspended";

  await Promise.all([
    sb
      .from("users")
      .update({ status: nextUserStatus, updated_at: new Date().toISOString() })
      .eq("id", member.user_id),
    sb
      .from("members")
      .update({ status: nextMemberStatus, updated_at: new Date().toISOString() })
      .eq("id", member.id),
  ]);

  if (isApprove) {
    await createNotification({
      type: "system",
      titleBn: "আপনার নিবন্ধন অনুমোদিত হয়েছে",
      titleEn: "Your Registration Has Been Approved",
      messageBn: `স্টাফ কল্যাণ সমিতিতে স্বাগতম! আপনার সদস্য আইডি: ${member.membership_id}। এখন আপনি লগইন করতে পারবেন।`,
      messageEn: `Welcome to Staff Kollan Shomiti! Your Membership ID is ${member.membership_id}. You can now sign in.`,
      linkUrl: "/login",
      recipientUserIds: [Number(member.user_id)],
      createdBy: auth.user.id,
    });
  }

  await logAudit({
    actor: auth.user,
    action: isApprove ? "MEMBER_REGISTRATION_APPROVED" : "MEMBER_REGISTRATION_REJECTED",
    entityType: "user",
    entityId: member.user_id,
    details: { memberId, phone: member.phone, membershipId: member.membership_id },
  });

  return NextResponse.json({ ok: true, userStatus: nextUserStatus });
}

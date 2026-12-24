import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase";
import { createNotification, logAudit, requireApiAuth } from "@/lib/auth";

const submitSchema = z.object({
  contributionId: z.coerce.number().int().positive(),
  paymentMethod: z.enum(["cash", "bkash", "nagad", "rocket", "bank", "cheque", "other"]),
  paidToMemberId: z.coerce.number().int().positive("Please select the admin you paid to."),
  paymentRef: z.string().max(120).optional().nullable(),
  notes: z.string().max(500).optional().nullable(),
  attachmentUrl: z.string().max(3_500_000).optional().nullable(),
  attachmentName: z.string().max(200).optional().nullable(),
});

const METHOD_LABELS: Record<string, { bn: string; en: string }> = {
  cash: { bn: "নগদ (Cash)", en: "Cash" },
  bkash: { bn: "বিকাশ (bKash)", en: "bKash" },
  nagad: { bn: "নগদ (Nagad)", en: "Nagad" },
  rocket: { bn: "রকেট (Rocket)", en: "Rocket" },
  bank: { bn: "ব্যাংক ট্রান্সফার", en: "Bank Transfer" },
  cheque: { bn: "চেক", en: "Cheque" },
  other: { bn: "অন্যান্য", en: "Other" },
};

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;

  if (!auth.user.memberId) {
    return NextResponse.json(
      { error: "No member profile is linked to this account." },
      { status: 400 }
    );
  }

  const body = await req.json();
  const parsed = submitSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid submission data." },
      { status: 400 }
    );
  }

  const { contributionId, paymentMethod, paidToMemberId, paymentRef, notes, attachmentUrl, attachmentName } = parsed.data;
  const sb = getSupabaseAdmin();

  // Verify the contribution exists and belongs to the logged-in member
  const { data: contrib } = await sb
    .from("member_contributions")
    .select("id, member_id, period_month, amount, status")
    .eq("id", contributionId)
    .maybeSingle();

  if (!contrib || Number(contrib.member_id) !== Number(auth.user.memberId)) {
    return NextResponse.json({ error: "Deposit record not found." }, { status: 404 });
  }

  if (contrib.status === "paid") {
    return NextResponse.json(
      { error: "This month's deposit is already confirmed as paid." },
      { status: 400 }
    );
  }

  if (contrib.status === "waived") {
    return NextResponse.json(
      { error: "This month's deposit has been waived." },
      { status: 400 }
    );
  }

  // Verify paidToMemberId exists
  const { data: adminMember } = await sb
    .from("members")
    .select("id, user_id, full_name_bn, full_name_en, phone")
    .eq("id", paidToMemberId)
    .is("deleted_at", null)
    .maybeSingle();

  if (!adminMember) {
    return NextResponse.json(
      { error: "Selected admin was not found." },
      { status: 400 }
    );
  }

  const paidToName = adminMember.full_name_en || adminMember.full_name_bn || adminMember.phone;
  const submittedAt = new Date().toISOString();

  const { error: updateErr } = await sb
    .from("member_contributions")
    .update({
      status: "submitted",
      payment_method: paymentMethod,
      paid_to_member_id: paidToMemberId,
      paid_to_name: paidToName,
      payment_ref: paymentRef?.trim() || null,
      notes: notes?.trim() || null,
      attachment_url: attachmentUrl || null,
      attachment_name: attachmentName?.trim() || null,
      submitted_at: submittedAt,
    })
    .eq("id", contributionId);

  if (updateErr) {
    return NextResponse.json({ error: updateErr.message }, { status: 400 });
  }

  // Notify the selected admin + all other super_admin/admin/accountant users
  const { data: staffRoles } = await sb
    .from("user_roles")
    .select("user_id, roles!inner(name)")
    .in("roles.name", ["super_admin", "admin", "accountant"]);

  const notifyIds = Array.from(
    new Set(
      [
        adminMember.user_id ? Number(adminMember.user_id) : null,
        ...(staffRoles || []).map((r) => Number(r.user_id)),
      ].filter((id): id is number => id !== null && Number.isFinite(id))
    )
  );

  if (notifyIds.length > 0) {
    const methodLabel = METHOD_LABELS[paymentMethod] || { bn: paymentMethod, en: paymentMethod };
    const senderName = auth.user.fullNameEn || auth.user.fullNameBn || auth.user.phone;
    await createNotification({
      type: "finance",
      titleBn: `মাসিক চাঁদা জমা হয়েছে (${contrib.period_month})`,
      titleEn: `Monthly Deposit Submitted (${contrib.period_month})`,
      messageBn: `${senderName} ${methodLabel.bn} মাধ্যমে ৳${contrib.amount} (${paidToName} বরাবর) পরিশোধের তথ্য জমা দিয়েছেন। অনুগ্রহ করে নিশ্চিত করুন।`,
      messageEn: `${senderName} submitted BDT ${contrib.amount} via ${methodLabel.en} paid to ${paidToName}. Please review and confirm.`,
      linkUrl: "/admin/finance",
      recipientUserIds: notifyIds,
      createdBy: auth.user.id,
    });
  }

  await logAudit({
    actor: auth.user,
    action: "DEPOSIT_SUBMITTED_BY_MEMBER",
    entityType: "member_contributions",
    entityId: contributionId,
    details: {
      periodMonth: contrib.period_month,
      amount: Number(contrib.amount),
      paymentMethod,
      paidToMemberId,
      paidToName,
      paymentRef: paymentRef?.trim() || null,
    },
  });

  return NextResponse.json({
    ok: true,
    status: "submitted",
    paymentMethod,
    paidToMemberId,
    paidToName,
    paymentRef: paymentRef?.trim() || null,
    attachmentUrl: attachmentUrl || null,
    attachmentName: attachmentName?.trim() || null,
    submittedAt,
  });
}

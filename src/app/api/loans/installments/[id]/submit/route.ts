import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase";
import { createNotification, logAudit, requireApiAuth } from "@/lib/auth";

const submitEmiSchema = z.object({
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

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;

  if (!auth.user.memberId) {
    return NextResponse.json(
      { error: "No member profile is linked to this account." },
      { status: 400 }
    );
  }

  const installmentId = Number((await context.params).id);
  const body = await req.json();
  const parsed = submitEmiSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid EMI submission data." },
      { status: 400 }
    );
  }

  const { paymentMethod, paidToMemberId, paymentRef, notes, attachmentUrl, attachmentName } = parsed.data;
  const sb = getSupabaseAdmin();

  const { data: inst } = await sb
    .from("loan_installments")
    .select("id, loan_id, installment_no, due_month, amount, is_penalty, status, loans!inner(id, member_id, loan_code, status)")
    .eq("id", installmentId)
    .maybeSingle();

  if (!inst) {
    return NextResponse.json({ error: "Installment not found." }, { status: 404 });
  }

  const loan = Array.isArray(inst.loans) ? inst.loans[0] : inst.loans;
  if (!loan || Number(loan.member_id) !== Number(auth.user.memberId)) {
    return NextResponse.json(
      { error: "You can only submit EMI payments for your own loan." },
      { status: 403 }
    );
  }

  if (inst.status === "paid") {
    return NextResponse.json(
      { error: "This installment is already confirmed as paid." },
      { status: 400 }
    );
  }

  const { data: adminMember } = await sb
    .from("members")
    .select("id, user_id, full_name_bn, full_name_en, phone")
    .eq("id", paidToMemberId)
    .is("deleted_at", null)
    .maybeSingle();

  if (!adminMember) {
    return NextResponse.json({ error: "Selected admin was not found." }, { status: 400 });
  }

  const paidToName = adminMember.full_name_en || adminMember.full_name_bn || adminMember.phone;
  const submittedAt = new Date().toISOString();

  const { error: updateErr } = await sb
    .from("loan_installments")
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
    .eq("id", installmentId);

  if (updateErr) {
    return NextResponse.json({ error: updateErr.message }, { status: 400 });
  }

  // Notify selected admin + all staff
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
    const label = inst.is_penalty ? "10% Penalty" : `EMI #${inst.installment_no}`;
    await createNotification({
      type: "finance",
      titleBn: `ঋণের কিস্তি জমা হয়েছে (${loan.loan_code})`,
      titleEn: `Loan EMI Submitted (${loan.loan_code})`,
      messageBn: `${senderName} ${label} বাবদ ${methodLabel.bn} মাধ্যমে ৳${inst.amount} (${paidToName} বরাবর) জমা দিয়েছেন। অনুগ্রহ করে নিশ্চিত করুন।`,
      messageEn: `${senderName} submitted ${label} of BDT ${inst.amount} via ${methodLabel.en} paid to ${paidToName}. Please review and confirm.`,
      linkUrl: "/admin/loans",
      recipientUserIds: notifyIds,
      createdBy: auth.user.id,
    });
  }

  await logAudit({
    actor: auth.user,
    action: "EMI_SUBMITTED_BY_MEMBER",
    entityType: "loan_installments",
    entityId: installmentId,
    details: {
      loanCode: loan.loan_code,
      installmentNo: inst.installment_no,
      amount: Number(inst.amount),
      paymentMethod,
      paidToMemberId,
      paidToName,
      paymentRef: paymentRef?.trim() || null,
      hasAttachment: Boolean(attachmentUrl),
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

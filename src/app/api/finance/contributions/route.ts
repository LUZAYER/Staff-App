import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase";
import { createNotification, logAudit, requireApiRole } from "@/lib/auth";
import { getCurrentDhakaMonth } from "@/lib/finance";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const createReqSchema = z.object({
  periodMonth: z.string().regex(/^\d{4}-\d{2}$/, "Use YYYY-MM format (e.g. 2026-12)."),
  amount: z.coerce.number().positive("Amount must be greater than zero.").optional(),
  notes: z.string().optional().nullable(),
});

async function getLastDepositAmount(sb: ReturnType<typeof getSupabaseAdmin>): Promise<number> {
  const { data } = await sb
    .from("member_contributions")
    .select("amount, period_month")
    .order("period_month", { ascending: false })
    .limit(1)
    .maybeSingle();

  const val = data?.amount ? Number(data.amount) : 0;
  return val > 0 ? val : 1000;
}

async function ensureCurrentMonthDeposits(sb: ReturnType<typeof getSupabaseAdmin>) {
  const currentPeriod = getCurrentDhakaMonth();
  const { data: activeMembers } = await sb
    .from("members")
    .select("id")
    .is("deleted_at", null)
    .eq("status", "active");

  if (!activeMembers || activeMembers.length === 0) return;

  // Determine rate: existing current month rate, else latest month rate, else 1000
  const { data: sameMonth } = await sb
    .from("member_contributions")
    .select("amount")
    .eq("period_month", currentPeriod)
    .limit(1)
    .maybeSingle();

  let amount = sameMonth?.amount ? Number(sameMonth.amount) : 0;
  if (amount <= 0) {
    amount = await getLastDepositAmount(sb);
  }

  const rows = activeMembers.map((m) => ({
    member_id: m.id,
    period_month: currentPeriod,
    amount,
    status: "pending",
  }));

  await sb
    .from("member_contributions")
    .upsert(rows, { onConflict: "member_id,period_month", ignoreDuplicates: true });
}

export async function GET(req: NextRequest) {
  const auth = await requireApiRole(["super_admin", "admin", "accountant", "committee_member"]);
  if (auth.error) return auth.error;

  const monthParam = new URL(req.url).searchParams.get("month") || "";
  const sb = getSupabaseAdmin();

  // Guarantee current month's deposit always exists by default for all active members
  await ensureCurrentMonthDeposits(sb);

  // Fetch all distinct available months so the UI dropdown always has them
  const { data: allMonthsData } = await sb
    .from("member_contributions")
    .select("period_month")
    .order("period_month", { ascending: false });

  const months = Array.from(
    new Set((allMonthsData || []).map((r) => String(r.period_month)))
  );

  let query = sb
    .from("member_contributions")
    .select(
      "id, member_id, period_month, amount, status, paid_at, submitted_at, payment_method, paid_to_member_id, paid_to_name, payment_ref, attachment_url, attachment_name, notes, transaction_id, members!member_contributions_member_id_fkey!inner(id, membership_id, full_name_bn, full_name_en, phone, photo_url)"
    )
    .order("period_month", { ascending: false });

  if (monthParam && monthParam !== "all") {
    query = query.eq("period_month", monthParam);
  }

  const { data, error: fetchError } = await query;
  if (fetchError) {
    console.error("Failed to fetch member contributions:", fetchError);
    return NextResponse.json({ error: fetchError.message }, { status: 500 });
  }

  const items = (data || []).map((c) => {
    const m = Array.isArray(c.members) ? c.members[0] : c.members;
    return {
      id: c.id,
      member_id: c.member_id,
      period_month: c.period_month,
      amount: Number(c.amount),
      status: c.status,
      paid_at: c.paid_at,
      submitted_at: c.submitted_at ?? null,
      payment_method: c.payment_method ?? null,
      paid_to_member_id: c.paid_to_member_id ?? null,
      paid_to_name: c.paid_to_name ?? null,
      payment_ref: c.payment_ref ?? null,
      attachment_url: c.attachment_url ?? null,
      attachment_name: c.attachment_name ?? null,
      notes: c.notes,
      transaction_id: c.transaction_id,
      membership_id: m?.membership_id ?? "",
      full_name_bn: m?.full_name_bn ?? "",
      full_name_en: m?.full_name_en ?? "",
      phone: m?.phone ?? "",
      photo_url: m?.photo_url ?? null,
    };
  });

  let totalExpected = 0;
  let totalCollected = 0;
  let totalDue = 0;
  let paidCount = 0;
  let pendingCount = 0;
  let submittedCount = 0;

  for (const item of items) {
    totalExpected += item.amount;
    if (item.status === "paid") {
      totalCollected += item.amount;
      paidCount += 1;
    } else if (item.status === "submitted") {
      totalDue += item.amount;
      submittedCount += 1;
    } else if (item.status === "pending") {
      totalDue += item.amount;
      pendingCount += 1;
    }
  }

  const defaultAmount = await getLastDepositAmount(sb);

  return NextResponse.json({
    items,
    months,
    defaultAmount,
    summary: {
      totalExpected,
      totalCollected,
      totalDue,
      paidCount,
      pendingCount,
      submittedCount,
    },
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiRole(["super_admin", "admin", "accountant"]);
  if (auth.error) return auth.error;

  const body = await req.json();
  const parsed = createReqSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid deposit requirement." },
      { status: 400 }
    );
  }

  const { periodMonth, notes } = parsed.data;
  const sb = getSupabaseAdmin();
  const amount =
    parsed.data.amount && parsed.data.amount > 0
      ? parsed.data.amount
      : await getLastDepositAmount(sb);

  const { data: activeMembers } = await sb
    .from("members")
    .select("id, user_id")
    .is("deleted_at", null)
    .eq("status", "active");

  if (!activeMembers || activeMembers.length === 0) {
    return NextResponse.json(
      { error: "No active members found to assign deposits." },
      { status: 400 }
    );
  }

  const rows = activeMembers.map((m) => ({
    member_id: m.id,
    period_month: periodMonth,
    amount,
    status: "pending",
    notes: notes?.trim() || null,
  }));

  const { error } = await sb
    .from("member_contributions")
    .upsert(rows, { onConflict: "member_id,period_month", ignoreDuplicates: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  const recipientUserIds = activeMembers
    .map((m) => (m.user_id ? Number(m.user_id) : null))
    .filter((id): id is number => id !== null);

  if (recipientUserIds.length > 0) {
    await createNotification({
      type: "finance",
      titleBn: `নতুন মাসিক চাঁদার নোটিশ (${periodMonth})`,
      titleEn: `New Monthly Deposit Due (${periodMonth})`,
      messageBn: `${periodMonth} মাসের জন্য ৳${amount} চাঁদা নির্ধারণ করা হয়েছে। অনুগ্রহ করে পরিশোধ করুন।`,
      messageEn: `Monthly deposit of BDT ${amount} is now due for ${periodMonth}.`,
      linkUrl: "/member/finance",
      recipientUserIds,
      createdBy: auth.user.id,
    });
  }

  await logAudit({
    actor: auth.user,
    action: "MONTHLY_DEPOSIT_CREATED",
    entityType: "member_contributions",
    entityId: periodMonth,
    details: { periodMonth, amount, memberCount: activeMembers.length },
  });

  return NextResponse.json(
    { ok: true, periodMonth, memberCount: activeMembers.length },
    { status: 201 }
  );
}

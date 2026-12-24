import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { createNotification, logAudit } from "@/lib/auth";

export const dynamic = "force-dynamic";

async function getLastDepositAmount(
  sb: ReturnType<typeof getSupabaseAdmin>
): Promise<number> {
  const { data } = await sb
    .from("member_contributions")
    .select("amount, period_month")
    .order("period_month", { ascending: false })
    .limit(1)
    .maybeSingle();

  const val = data?.amount ? Number(data.amount) : 0;
  return val > 0 ? val : 1000;
}

/**
 * Daily cron endpoint (runs at 03:00 UTC / 09:00 AM BST via vercel.json):
 * 1. On the 1st of every month: creates the new monthly deposit requirement
 *    (based on last month's amount, default 1000 BDT) and notifies all active members.
 * 2. From the 25th onward every day: sends a daily reminder notification to every
 *    member who still has a pending/unpaid deposit for the current month.
 */
export async function GET(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret) {
    const authHeader = req.headers.get("authorization");
    if (authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  // Use Bangladesh Time (UTC+6)
  const nowBst = new Date(Date.now() + 6 * 60 * 60 * 1000);
  const year = nowBst.getUTCFullYear();
  const month = String(nowBst.getUTCMonth() + 1).padStart(2, "0");
  const day = nowBst.getUTCDate();
  const currentPeriod = `${year}-${month}`;

  const sb = getSupabaseAdmin();
  const actions: string[] = [];

  // 1. Every 1st of the month: drop new deposit & notify all active members
  if (day === 1) {
    const amount = await getLastDepositAmount(sb);
    const { data: activeMembers } = await sb
      .from("members")
      .select("id, user_id")
      .is("deleted_at", null)
      .eq("status", "active");

    if (activeMembers && activeMembers.length > 0) {
      const rows = activeMembers.map((m) => ({
        member_id: m.id,
        period_month: currentPeriod,
        amount,
        status: "pending",
      }));

      await sb
        .from("member_contributions")
        .upsert(rows, { onConflict: "member_id,period_month", ignoreDuplicates: true });

      const recipientUserIds = activeMembers
        .map((m) => (m.user_id ? Number(m.user_id) : null))
        .filter((id): id is number => id !== null);

      if (recipientUserIds.length > 0) {
        await createNotification({
          type: "finance",
          titleBn: `নতুন মাসিক চাঁদার নোটিশ (${currentPeriod})`,
          titleEn: `New Monthly Deposit Dropped (${currentPeriod})`,
          messageBn: `${currentPeriod} মাসের জন্য ৳${amount} চাঁদা নির্ধারণ করা হয়েছে। অনুগ্রহ করে ২৫ তারিখের মধ্যে পরিশোধ করুন।`,
          messageEn: `Monthly deposit of BDT ${amount} for ${currentPeriod} is now open. Please pay by the 25th.`,
          linkUrl: "/member/finance",
          recipientUserIds,
        });
      }

      actions.push(`created_monthly_deposit:${currentPeriod}:${amount}:${activeMembers.length}`);
      await logAudit({
        action: "CRON_MONTHLY_DEPOSIT_DROPPED",
        entityType: "member_contributions",
        entityId: currentPeriod,
        details: { amount, memberCount: activeMembers.length },
      });
    }
  }

  // 2. From the 25th onward every day: remind members with unpaid deposits
  if (day >= 25) {
    const { data: unpaidRows } = await sb
      .from("member_contributions")
      .select("member_id, amount, period_month, members!member_contributions_member_id_fkey(user_id)")
      .eq("status", "pending")
      .lte("period_month", currentPeriod);

    const overdueByUser = new Map<number, number>();
    for (const row of unpaidRows || []) {
      const mem = Array.isArray(row.members) ? row.members[0] : row.members;
      const uid = mem?.user_id ? Number(mem.user_id) : null;
      if (!uid) continue;
      overdueByUser.set(uid, (overdueByUser.get(uid) || 0) + Number(row.amount || 0));
    }

    for (const [uid, totalDue] of overdueByUser.entries()) {
      await createNotification({
        type: "finance",
        titleBn: `বকেয়া চাঁদার দৈনিক রিমাইন্ডার (${currentPeriod})`,
        titleEn: `Daily Unpaid Deposit Reminder (${currentPeriod})`,
        messageBn: `আপনার ৳${totalDue} মাসিক চাঁদা এখনো বকেয়া রয়েছে। অনুগ্রহ করে দ্রুত পরিশোধ করুন।`,
        messageEn: `You have an unpaid monthly deposit due of BDT ${totalDue}. Please clear it as soon as possible.`,
        linkUrl: "/member/finance",
        recipientUserIds: [uid],
      });
    }

    actions.push(`sent_overdue_reminders:${overdueByUser.size}`);
    await logAudit({
      action: "CRON_OVERDUE_REMINDERS_SENT",
      entityType: "notifications",
      entityId: currentPeriod,
      details: { remindedUsers: overdueByUser.size, day },
    });
  }

  return NextResponse.json({
    ok: true,
    bstDate: `${currentPeriod}-${String(day).padStart(2, "0")}`,
    actions,
  });
}

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase";
import { createNotification, logAudit, requireApiAuth } from "@/lib/auth";
import { generateRefCode } from "@/lib/utils";

const reqSchema = z.object({
  amount: z.coerce.number().positive("Amount must be greater than zero."),
  notes: z.string().optional().nullable(),
});

function addMonths(dateStr: string, months: number): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + months);
  return d.toISOString().slice(0, 10);
}

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;

  if (!auth.user.memberId) {
    return NextResponse.json(
      { error: "Only registered members can request a loan." },
      { status: 403 }
    );
  }

  const body = await req.json();
  const parsed = reqSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid loan request." },
      { status: 400 }
    );
  }

  const principal = Math.round(parsed.data.amount * 100) / 100;
  const monthlyEmi = Math.round((principal / 10) * 100) / 100;
  const today = new Date().toISOString().slice(0, 10);
  const loanCode = generateRefCode("LNREQ");
  const sb = getSupabaseAdmin();

  const { data: loan, error } = await sb
    .from("loans")
    .insert({
      loan_code: loanCode,
      member_id: auth.user.memberId,
      principal_amount: principal,
      monthly_emi: monthlyEmi,
      penalty_applied: false,
      penalty_amount: 0,
      total_payable: principal,
      total_paid: 0,
      issued_date: today,
      due_date_12m: addMonths(today, 12),
      status: "requested",
      notes: parsed.data.notes?.trim() || null,
      created_by: auth.user.id,
    })
    .select("id")
    .single();

  if (error || !loan) {
    return NextResponse.json({ error: error?.message || "Failed to submit loan request." }, { status: 400 });
  }

  const { data: adminRoles } = await sb
    .from("user_roles")
    .select("user_id, roles!inner(name)")
    .in("roles.name", ["super_admin", "admin", "accountant"]);

  const adminIds = Array.from(new Set((adminRoles || []).map((r) => Number(r.user_id))));
  if (adminIds.length > 0) {
    await createNotification({
      type: "finance",
      titleBn: `নতুন ঋণের আবেদন (${loanCode})`,
      titleEn: `New Loan Request (${loanCode})`,
      messageBn: `${auth.user.fullNameBn} ৳${principal} ঋণের আবেদন করেছেন।`,
      messageEn: `${auth.user.fullNameEn} requested a loan of BDT ${principal}.`,
      linkUrl: "/admin/loans",
      recipientUserIds: adminIds,
      createdBy: auth.user.id,
    });
  }

  await logAudit({
    actor: auth.user,
    action: "LOAN_REQUEST_SUBMITTED",
    entityType: "loan",
    entityId: loanCode,
    details: { principal, monthlyEmi },
  });

  return NextResponse.json({ ok: true, id: loan.id, loanCode }, { status: 201 });
}

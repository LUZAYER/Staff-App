import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import {
  createNotification,
  hasRole,
  logAudit,
  requireApiAuth,
} from "@/lib/auth";
import { generateRefCode } from "@/lib/utils";

const welfareSchema = z.object({
  category: z.enum([
    "financial_assistance",
    "medical_assistance",
    "emergency_support",
    "welfare_benefit",
    "complaint",
    "suggestion",
    "general_request",
  ]),
  subject: z.string().min(3),
  description: z.string().min(10),
  requestedAmount: z.coerce.number().min(0).default(0),
});

export async function GET() {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;

  const db = getDb();
  const isStaffUser = hasRole(auth.user, [
    "super_admin",
    "admin",
    "committee_member",
    "accountant",
  ]);

  if (isStaffUser) {
    const items = db
      .prepare(
        `SELECT w.*, m.membership_id, m.full_name_bn AS member_name_bn, m.full_name_en AS member_name_en,
                m.phone AS member_phone, d.name_bn AS department_name_bn, d.name_en AS department_name_en
         FROM welfare_applications w
         INNER JOIN members m ON m.id = w.member_id
         LEFT JOIN departments d ON d.id = m.department_id
         ORDER BY w.created_at DESC`
      )
      .all();
    return NextResponse.json({ items });
  }

  if (!auth.user.memberId) {
    return NextResponse.json({ items: [] });
  }

  // Members NEVER see internal_notes
  const items = db
    .prepare(
      `SELECT id, app_id, member_id, category, subject, description, requested_amount,
              approved_amount, status, admin_response, reviewed_at, created_at, updated_at
       FROM welfare_applications
       WHERE member_id = ?
       ORDER BY created_at DESC`
    )
    .all(auth.user.memberId);

  return NextResponse.json({ items });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;

  if (!auth.user.memberId) {
    return NextResponse.json(
      { error: "Only registered members can submit welfare applications." },
      { status: 403 }
    );
  }

  const body = await req.json();
  const parsed = welfareSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid application input" },
      { status: 400 }
    );
  }

  const db = getDb();
  const appId = generateRefCode("WLF");
  const d = parsed.data;

  const res = db
    .prepare(
      `INSERT INTO welfare_applications (app_id, member_id, category, subject, description, requested_amount, status)
       VALUES (?, ?, ?, ?, ?, ?, 'submitted')`
    )
    .run(appId, auth.user.memberId, d.category, d.subject, d.description, d.requestedAmount);

  const staffIds = (
    db
      .prepare(
        `SELECT DISTINCT u.id FROM users u
         INNER JOIN user_roles ur ON ur.user_id = u.id
         INNER JOIN roles r ON r.id = ur.role_id
         WHERE r.name IN ('super_admin', 'admin', 'committee_member')`
      )
      .all() as Array<{ id: number }>
  ).map((u) => u.id);

  createNotification({
    type: "welfare",
    titleBn: `নতুন কল্যাণ আবেদন (${appId})`,
    titleEn: `New Welfare Request (${appId})`,
    messageBn: `${auth.user.fullNameBn}: ${d.subject}`,
    messageEn: `${auth.user.fullNameEn}: ${d.subject}`,
    linkUrl: "/admin/welfare",
    recipientUserIds: staffIds,
    createdBy: auth.user.id,
  });

  logAudit({
    actor: auth.user,
    action: "WELFARE_APP_SUBMITTED",
    entityType: "welfare_application",
    entityId: appId,
    details: { category: d.category, requestedAmount: d.requestedAmount },
  });

  return NextResponse.json({ id: Number(res.lastInsertRowid), appId }, { status: 201 });
}

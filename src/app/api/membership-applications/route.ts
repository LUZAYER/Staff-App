import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ensureBootstrapped } from "@/lib/bootstrap";
import { getDb } from "@/lib/db";
import { createNotification, requireApiRole } from "@/lib/auth";
import { generateRefCode } from "@/lib/utils";
import { isValidBdPhone, normalizePhone } from "@/lib/phone";

const appSchema = z.object({
  fullNameBn: z.string().min(2),
  fullNameEn: z.string().min(2),
  guardianName: z.string().optional().nullable(),
  employeeId: z.string().optional().nullable(),
  designation: z.string().min(2),
  departmentId: z.coerce.number().int().positive().optional().nullable(),
  workplace: z.string().optional().nullable(),
  phone: z.string().min(10),
  presentAddress: z.string().optional().nullable(),
  permanentAddress: z.string().optional().nullable(),
  nomineeName: z.string().optional().nullable(),
  nomineeRelation: z.string().optional().nullable(),
  emergencyContact: z.string().optional().nullable(),
});

export async function GET() {
  ensureBootstrapped();
  const auth = await requireApiRole(["super_admin", "admin", "committee_member"]);
  if (auth.error) return auth.error;

  const items = getDb()
    .prepare(
      `SELECT a.*, d.name_bn AS department_name_bn, d.name_en AS department_name_en
       FROM membership_applications a
       LEFT JOIN departments d ON d.id = a.department_id
       ORDER BY a.created_at DESC`
    )
    .all();

  return NextResponse.json({ items });
}

export async function POST(req: NextRequest) {
  ensureBootstrapped();
  const body = await req.json();
  const parsed = appSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Please complete all required fields." },
      { status: 400 }
    );
  }
  const d = parsed.data;
  const phone = normalizePhone(d.phone);
  if (!isValidBdPhone(phone)) {
    return NextResponse.json(
      { error: "Please provide a valid Bangladeshi phone number." },
      { status: 400 }
    );
  }
  const appCode = generateRefCode("APP");
  const db = getDb();

  const res = db
    .prepare(
      `INSERT INTO membership_applications
       (app_code, full_name_bn, full_name_en, guardian_name, employee_id, designation,
        department_id, workplace, phone, email, present_address, permanent_address,
        nominee_name, nominee_relation, emergency_contact, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?, ?, ?, ?, ?, 'submitted')`
    )
    .run(
      appCode,
      d.fullNameBn,
      d.fullNameEn,
      d.guardianName || null,
      d.employeeId || null,
      d.designation,
      d.departmentId || null,
      d.workplace || null,
      phone,
      d.presentAddress || null,
      d.permanentAddress || null,
      d.nomineeName || null,
      d.nomineeRelation || null,
      d.emergencyContact || null
    );

  const adminUsers = db
    .prepare(
      `SELECT DISTINCT u.id FROM users u
       INNER JOIN user_roles ur ON ur.user_id = u.id
       INNER JOIN roles r ON r.id = ur.role_id
       WHERE r.name IN ('super_admin', 'admin')`
    )
    .all() as Array<{ id: number }>;

  createNotification({
    type: "system",
    titleBn: `নতুন সদস্যপদ আবেদন (${appCode})`,
    titleEn: `New Membership Application (${appCode})`,
    messageBn: `${d.fullNameBn} (${phone}) সদস্যপদের জন্য আবেদন করেছেন।`,
    messageEn: `${d.fullNameEn} (${phone}) submitted a membership application.`,
    linkUrl: "/admin/members",
    recipientUserIds: adminUsers.map((u) => u.id),
  });

  return NextResponse.json({ id: Number(res.lastInsertRowid), appCode }, { status: 201 });
}

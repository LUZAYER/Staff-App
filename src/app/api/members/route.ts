import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { hashPassword, logAudit, requireApiRole } from "@/lib/auth";

const memberSchema = z.object({
  fullNameBn: z.string().min(2),
  fullNameEn: z.string().min(2),
  guardianName: z.string().optional().nullable(),
  employeeId: z.string().optional().nullable(),
  designationBn: z.string().optional().nullable(),
  designationEn: z.string().optional().nullable(),
  departmentId: z.coerce.number().int().positive().optional().nullable(),
  workplace: z.string().optional().nullable(),
  phone: z.string().min(8),
  email: z.string().email().optional().nullable().or(z.literal("")),
  presentAddress: z.string().optional().nullable(),
  permanentAddress: z.string().optional().nullable(),
  joiningDate: z.string().min(4),
  membershipCategory: z.enum(["regular", "life", "honorary", "associate"]).default("regular"),
  status: z.enum(["active", "inactive", "suspended", "retired"]).default("active"),
  emergencyContactName: z.string().optional().nullable(),
  emergencyContactPhone: z.string().optional().nullable(),
  nomineeName: z.string().optional().nullable(),
  nomineeRelation: z.string().optional().nullable(),
  nomineePhone: z.string().optional().nullable(),
  createLoginAccount: z.boolean().optional(),
  password: z.string().optional(),
});

export async function GET(req: NextRequest) {
  const auth = await requireApiRole(["super_admin", "admin", "committee_member", "accountant"]);
  if (auth.error) return auth.error;

  const db = getDb();
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim();
  const status = searchParams.get("status") || "";
  const departmentId = searchParams.get("departmentId") || "";

  const where: string[] = ["m.deleted_at IS NULL"];
  const params: Array<string | number> = [];

  if (q) {
    where.push(
      "(m.full_name_bn LIKE ? OR m.full_name_en LIKE ? OR m.membership_id LIKE ? OR m.phone LIKE ? OR m.employee_id LIKE ?)"
    );
    const like = `%${q}%`;
    params.push(like, like, like, like, like);
  }
  if (status && status !== "all") {
    where.push("m.status = ?");
    params.push(status);
  }
  if (departmentId && departmentId !== "all") {
    where.push("m.department_id = ?");
    params.push(Number(departmentId));
  }

  const members = db
    .prepare(
      `SELECT m.*, d.name_bn AS department_name_bn, d.name_en AS department_name_en
       FROM members m
       LEFT JOIN departments d ON d.id = m.department_id
       WHERE ${where.join(" AND ")}
       ORDER BY m.id DESC`
    )
    .all(...params);

  const departments = db
    .prepare(`SELECT id, code, name_bn, name_en FROM departments WHERE is_active = 1 ORDER BY name_en`)
    .all();

  return NextResponse.json({ items: members, departments });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiRole(["super_admin", "admin"]);
  if (auth.error) return auth.error;

  const body = await req.json();
  const parsed = memberSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid member payload" },
      { status: 400 }
    );
  }

  const db = getDb();
  const d = parsed.data;
  const countRow = db.prepare(`SELECT COUNT(*) AS cnt FROM members`).get() as { cnt: number };
  const year = new Date().getFullYear();
  const membershipId = `SKS-${year}-${String(countRow.cnt + 1).padStart(3, "0")}`;

  let userId: number | null = null;
  if (d.createLoginAccount && d.email && d.password && d.password.length >= 6) {
    const existing = db.prepare(`SELECT id FROM users WHERE LOWER(email) = ?`).get(d.email.toLowerCase());
    if (!existing) {
      const uRes = db
        .prepare(
          `INSERT INTO users (email, phone, full_name_bn, full_name_en, password_hash, status)
           VALUES (?, ?, ?, ?, ?, 'active')`
        )
        .run(d.email.toLowerCase(), d.phone, d.fullNameBn, d.fullNameEn, hashPassword(d.password));
      userId = Number(uRes.lastInsertRowid);
      const memberRole = db.prepare(`SELECT id FROM roles WHERE name = 'member'`).get() as { id: number } | undefined;
      if (memberRole) {
        db.prepare(`INSERT OR IGNORE INTO user_roles (user_id, role_id) VALUES (?, ?)`).run(userId, memberRole.id);
      }
    }
  }

  const res = db
    .prepare(
      `INSERT INTO members
       (user_id, membership_id, employee_id, full_name_bn, full_name_en, guardian_name,
        designation_bn, designation_en, department_id, workplace, phone, email,
        present_address, permanent_address, joining_date, membership_category, status,
        emergency_contact_name, emergency_contact_phone, nominee_name, nominee_relation, nominee_phone)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      userId,
      membershipId,
      d.employeeId || null,
      d.fullNameBn,
      d.fullNameEn,
      d.guardianName || null,
      d.designationBn || null,
      d.designationEn || null,
      d.departmentId || null,
      d.workplace || null,
      d.phone,
      d.email || null,
      d.presentAddress || null,
      d.permanentAddress || null,
      d.joiningDate,
      d.membershipCategory,
      d.status,
      d.emergencyContactName || null,
      d.emergencyContactPhone || null,
      d.nomineeName || null,
      d.nomineeRelation || null,
      d.nomineePhone || null
    );

  const memberId = Number(res.lastInsertRowid);

  logAudit({
    actor: auth.user,
    action: "MEMBER_CREATED",
    entityType: "member",
    entityId: memberId,
    details: { membershipId, fullNameEn: d.fullNameEn },
  });

  return NextResponse.json({ id: memberId, membershipId }, { status: 201 });
}

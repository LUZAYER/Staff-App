import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ensureBootstrapped } from "@/lib/bootstrap";
import { getDb, withTransaction } from "@/lib/db";
import { createSession, hashPassword, logAudit } from "@/lib/auth";
import { isValidBdPhone, normalizePhone } from "@/lib/phone";

const registerSchema = z.object({
  phone: z.string().min(10),
  password: z.string().min(8, "Password must be at least 8 characters."),
  fullNameBn: z.string().min(2, "Full name in Bangla is required."),
  fullNameEn: z.string().min(2, "Full name in English is required."),
  employeeId: z.string().optional().nullable(),
  designation: z.string().min(2, "Designation is required."),
  departmentId: z.coerce.number().int().positive().optional().nullable(),
  workplace: z.string().optional().nullable(),
  guardianName: z.string().optional().nullable(),
  presentAddress: z.string().optional().nullable(),
  nomineeName: z.string().optional().nullable(),
  nomineeRelation: z.string().optional().nullable(),
  emergencyContact: z.string().optional().nullable(),
});

export async function POST(req: NextRequest) {
  ensureBootstrapped();
  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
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
        { error: "Please enter a valid Bangladeshi mobile number (e.g. 017XXXXXXXX)." },
        { status: 400 }
      );
    }

    const localPhone = phone.replace(/^\+88/, "");
    const db = getDb();

    const existing = db
      .prepare(`SELECT id FROM users WHERE phone = ? OR phone = ?`)
      .get(phone, localPhone);
    if (existing) {
      return NextResponse.json(
        { error: "An account with this phone number already exists." },
        { status: 409 }
      );
    }

    // Internal synthetic unique key for legacy SQLite email column (never shown to users)
    const internalKey = `${phone.replace("+", "")}@phone.sks.local`;

    const created = withTransaction((txDb) => {
      const uRes = txDb
        .prepare(
          `INSERT INTO users (email, phone, full_name_bn, full_name_en, password_hash, status, language)
           VALUES (?, ?, ?, ?, ?, 'active', 'bn')`
        )
        .run(
          internalKey,
          phone,
          d.fullNameBn.trim(),
          d.fullNameEn.trim(),
          hashPassword(d.password)
        );
      const userId = Number(uRes.lastInsertRowid);

      const memberRole = txDb
        .prepare(`SELECT id FROM roles WHERE name = 'member'`)
        .get() as { id: number };
      txDb
        .prepare(`INSERT OR IGNORE INTO user_roles (user_id, role_id) VALUES (?, ?)`)
        .run(userId, memberRole.id);

      const countRow = txDb
        .prepare(`SELECT COUNT(*) AS cnt FROM members`)
        .get() as { cnt: number };
      const membershipId = `SKS-${new Date().getFullYear()}-${String(countRow.cnt + 1).padStart(3, "0")}`;

      txDb
        .prepare(
          `INSERT INTO members
           (user_id, membership_id, employee_id, full_name_bn, full_name_en, guardian_name,
            designation_bn, designation_en, department_id, workplace, phone,
            present_address, joining_date, membership_category, status,
            emergency_contact_phone, nominee_name, nominee_relation)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'regular', 'active', ?, ?, ?)`
        )
        .run(
          userId,
          membershipId,
          d.employeeId?.trim() || null,
          d.fullNameBn.trim(),
          d.fullNameEn.trim(),
          d.guardianName?.trim() || null,
          d.designation.trim(),
          d.designation.trim(),
          d.departmentId || null,
          d.workplace?.trim() || null,
          phone,
          d.presentAddress?.trim() || null,
          new Date().toISOString().slice(0, 10),
          d.emergencyContact?.trim() || null,
          d.nomineeName?.trim() || null,
          d.nomineeRelation?.trim() || null
        );

      return { userId, membershipId };
    });

    await createSession(created.userId, {
      ip: req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null,
      userAgent: req.headers.get("user-agent") || null,
    });

    logAudit({
      action: "AUTH_REGISTERED",
      entityType: "user",
      entityId: created.userId,
      details: { phone, membershipId: created.membershipId },
    });

    return NextResponse.json(
      { ok: true, membershipId: created.membershipId, redirectTo: "/member" },
      { status: 201 }
    );
  } catch (err) {
    console.error("Register error:", err);
    return NextResponse.json(
      { error: "Unable to complete registration." },
      { status: 500 }
    );
  }
}

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ensureBootstrapped } from "@/lib/bootstrap";
import { getDb } from "@/lib/db";
import {
  createSession,
  logAudit,
  verifyPassword,
  type RoleName,
} from "@/lib/auth";
import { isValidBdPhone, normalizePhone } from "@/lib/phone";

const loginSchema = z.object({
  phone: z.string().min(10, "Please enter a valid Bangladeshi mobile number."),
  password: z.string().min(1, "Password is required."),
});

export async function POST(req: NextRequest) {
  ensureBootstrapped();
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse({
      phone: body.phone ?? body.identifier ?? "",
      password: body.password ?? "",
    });
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid credentials." },
        { status: 400 }
      );
    }

    const normalized = normalizePhone(parsed.data.phone);
    if (!isValidBdPhone(normalized)) {
      return NextResponse.json(
        { error: "Please enter a valid Bangladeshi phone number (e.g. +8801XXXXXXXXX or 01XXXXXXXXX)." },
        { status: 400 }
      );
    }

    const localForm = normalized.replace(/^\+88/, "");
    const db = getDb();

    const userRow = db
      .prepare(
        `SELECT id, email, phone, full_name_bn, full_name_en, password_hash, status, language
         FROM users
         WHERE phone = ? OR phone = ?`
      )
      .get(normalized, localForm) as
      | {
          id: number;
          email: string;
          phone: string | null;
          full_name_bn: string;
          full_name_en: string;
          password_hash: string;
          status: string;
          language: "bn" | "en";
        }
      | undefined;

    if (!userRow || !verifyPassword(parsed.data.password, userRow.password_hash)) {
      return NextResponse.json(
        { error: "Invalid phone number or password." },
        { status: 401 }
      );
    }

    if (userRow.status !== "active") {
      return NextResponse.json(
        { error: "Your account is currently suspended or pending approval." },
        { status: 403 }
      );
    }

    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      null;
    const userAgent = req.headers.get("user-agent") || null;

    await createSession(userRow.id, { ip, userAgent });

    const roleRows = db
      .prepare(
        `SELECT r.name FROM user_roles ur
         INNER JOIN roles r ON r.id = ur.role_id
         WHERE ur.user_id = ?`
      )
      .all(userRow.id) as Array<{ name: RoleName }>;
    const roles = roleRows.map((r) => r.name);

    logAudit({
      actor: {
        id: userRow.id,
        email: userRow.email,
        phone: userRow.phone,
        fullNameBn: userRow.full_name_bn,
        fullNameEn: userRow.full_name_en,
        status: userRow.status,
        language: userRow.language,
        roles,
        memberId: null,
        membershipId: null,
      },
      action: "AUTH_LOGIN",
      entityType: "user",
      entityId: userRow.id,
      ip,
    });

    const isAdminUser = roles.some((r) =>
      ["super_admin", "admin", "committee_member", "accountant"].includes(r)
    );

    return NextResponse.json({
      user: {
        id: userRow.id,
        phone: userRow.phone,
        fullNameBn: userRow.full_name_bn,
        fullNameEn: userRow.full_name_en,
        roles,
        language: userRow.language,
      },
      redirectTo: isAdminUser ? "/admin" : "/member",
    });
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json(
      { error: "Unable to process login right now." },
      { status: 500 }
    );
  }
}

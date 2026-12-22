import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase";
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

    const sb = getSupabaseAdmin();
    const { data: userRow, error } = await sb
      .from("users")
      .select("id, phone, full_name_bn, full_name_en, password_hash, status, language")
      .eq("phone", normalized)
      .maybeSingle();

    if (error || !userRow || !verifyPassword(parsed.data.password, userRow.password_hash)) {
      return NextResponse.json(
        { error: "Invalid phone number or password." },
        { status: 401 }
      );
    }

    if (userRow.status === "pending") {
      return NextResponse.json(
        { error: "আপনার অ্যাকাউন্টটি অ্যাডমিন অনুমোদনের অপেক্ষায় আছে। অনুমোদনের পর লগইন করতে পারবেন। / Your account is pending admin approval." },
        { status: 403 }
      );
    }
    if (userRow.status !== "active") {
      return NextResponse.json(
        { error: "Your account is currently suspended." },
        { status: 403 }
      );
    }

    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      null;
    const userAgent = req.headers.get("user-agent") || null;

    await createSession(Number(userRow.id), { ip, userAgent });

    const { data: roleRows } = await sb
      .from("user_roles")
      .select("roles(name)")
      .eq("user_id", userRow.id);

    const roles: RoleName[] = (roleRows || [])
      .map((r: { roles: { name: string } | { name: string }[] | null }) =>
        !r.roles ? null : Array.isArray(r.roles) ? r.roles[0]?.name : r.roles.name
      )
      .filter(Boolean) as RoleName[];

    await logAudit({
      actor: {
        id: Number(userRow.id),
        email: userRow.phone || "",
        phone: userRow.phone,
        fullNameBn: userRow.full_name_bn,
        fullNameEn: userRow.full_name_en,
        status: userRow.status,
        language: userRow.language === "en" ? "en" : "bn",
        roles,
        memberId: null,
        membershipId: null,
        organizationId: 1,
        organizationNameBn: "স্টাফ কল্যাণ সমিতি",
        organizationNameEn: "Staff Kollan Shomiti",
        organizationJoinCode: "SKS001",
        organizationPlan: "free",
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

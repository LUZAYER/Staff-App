import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase";
import { createSession, hashPassword, logAudit } from "@/lib/auth";
import { isValidBdPhone, normalizePhone } from "@/lib/phone";

const registerSchema = z.object({
  phone: z.string().min(10),
  password: z.string().min(8, "Password must be at least 8 characters."),
  fullNameBn: z.string().min(2, "Full name in Bangla is required."),
  fullNameEn: z.string().min(2, "Full name in English is required."),
  employeeId: z.string().optional().nullable(),
  designation: z.string().optional().nullable(),
  departmentId: z.coerce.number().int().positive().optional().nullable(),
  workplace: z.string().optional().nullable(),
  guardianName: z.string().optional().nullable(),
  presentAddress: z.string().optional().nullable(),
  nomineeName: z.string().optional().nullable(),
  nomineeRelation: z.string().optional().nullable(),
  emergencyContact: z.string().optional().nullable(),
});

export async function POST(req: NextRequest) {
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

    const sb = getSupabaseAdmin();
    const { data: existing } = await sb
      .from("users")
      .select("id")
      .eq("phone", phone)
      .maybeSingle();

    if (existing) {
      return NextResponse.json(
        { error: "An account with this phone number already exists." },
        { status: 409 }
      );
    }

    const { data: newUser, error: uErr } = await sb
      .from("users")
      .insert({
        phone,
        full_name_bn: d.fullNameBn.trim(),
        full_name_en: d.fullNameEn.trim(),
        password_hash: hashPassword(d.password),
        status: "active",
        language: "bn",
      })
      .select("id")
      .single();

    if (uErr || !newUser) {
      throw new Error(uErr?.message || "Failed to create user account.");
    }

    const { data: memberRole } = await sb
      .from("roles")
      .select("id")
      .eq("name", "member")
      .single();

    if (memberRole) {
      await sb.from("user_roles").insert({ user_id: newUser.id, role_id: memberRole.id });
    }

    const { count } = await sb.from("members").select("*", { count: "exact", head: true });
    const membershipId = `SKS-${new Date().getFullYear()}-${String((count ?? 0) + 1).padStart(3, "0")}`;

    await sb.from("members").insert({
      user_id: newUser.id,
      membership_id: membershipId,
      employee_id: d.employeeId?.trim() || null,
      full_name_bn: d.fullNameBn.trim(),
      full_name_en: d.fullNameEn.trim(),
      guardian_name: d.guardianName?.trim() || null,
      designation_bn: d.designation?.trim() || null,
      designation_en: d.designation?.trim() || null,
      department_id: d.departmentId || null,
      workplace: d.workplace?.trim() || null,
      phone,
      present_address: d.presentAddress?.trim() || null,
      joining_date: new Date().toISOString().slice(0, 10),
      membership_category: "regular",
      status: "active",
      emergency_contact_phone: d.emergencyContact?.trim() || null,
      nominee_name: d.nomineeName?.trim() || null,
      nominee_relation: d.nomineeRelation?.trim() || null,
    });

    await createSession(Number(newUser.id), {
      ip: req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null,
      userAgent: req.headers.get("user-agent") || null,
    });

    await logAudit({
      action: "AUTH_REGISTERED",
      entityType: "user",
      entityId: newUser.id,
      details: { phone, membershipId },
    });

    return NextResponse.json(
      { ok: true, membershipId, redirectTo: "/member" },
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

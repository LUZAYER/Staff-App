import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase";
import { createNotification, hashPassword, logAudit } from "@/lib/auth";
import { isValidBdPhone, normalizePhone } from "@/lib/phone";

const registerSchema = z.object({
  joinCode: z.string().min(4, "Organization join code is required."),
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

    // Look up target organization by join code
    const normalizedCode = d.joinCode.trim().toUpperCase();
    const { data: org } = await sb
      .from("organizations")
      .select("id, name_en, status")
      .eq("join_code", normalizedCode)
      .maybeSingle();

    if (!org || org.status !== "active") {
      return NextResponse.json(
        { error: "Invalid or inactive organization join code. Please verify with your admin." },
        { status: 404 }
      );
    }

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
        organization_id: org.id,
        phone,
        full_name_bn: d.fullNameBn.trim(),
        full_name_en: d.fullNameEn.trim(),
        password_hash: hashPassword(d.password),
        status: "pending",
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

    const { count } = await sb
      .from("members")
      .select("*", { count: "exact", head: true })
      .eq("organization_id", org.id);
    const membershipId = `${normalizedCode}-${String((count ?? 0) + 1).padStart(3, "0")}`;

    await sb.from("members").insert({
      organization_id: org.id,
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
      status: "inactive",
      emergency_contact_phone: d.emergencyContact?.trim() || null,
      nominee_name: d.nomineeName?.trim() || null,
      nominee_relation: d.nomineeRelation?.trim() || null,
    });

    // Notify only THIS organization's active admins / super_admins
    const { data: adminRoleRows } = await sb
      .from("user_roles")
      .select("user_id, roles!inner(name), users!inner(organization_id)")
      .in("roles.name", ["super_admin", "admin"])
      .eq("users.organization_id", org.id);

    const adminIds = Array.from(
      new Set((adminRoleRows || []).map((r) => Number(r.user_id)))
    );

    if (adminIds.length > 0) {
      await createNotification({
        type: "system",
        titleBn: `নতুন নিবন্ধন অনুমোদনের অপেক্ষায় (${membershipId})`,
        titleEn: `New Registration Pending Approval (${membershipId})`,
        messageBn: `${d.fullNameBn.trim()} (${phone}) নিবন্ধন করেছেন। অনুমোদনের পর তিনি লগইন করতে পারবেন।`,
        messageEn: `${d.fullNameEn.trim()} (${phone}) registered and is waiting for admin approval to sign in.`,
        linkUrl: "/admin/members",
        recipientUserIds: adminIds,
      });
    }

    await logAudit({
      action: "AUTH_REGISTERED_PENDING",
      entityType: "user",
      entityId: newUser.id,
      details: { phone, membershipId },
    });

    return NextResponse.json(
      { ok: true, pendingApproval: true, membershipId },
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

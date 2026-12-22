import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase";
import { createSession, hashPassword, logAudit } from "@/lib/auth";
import { isValidBdPhone, normalizePhone } from "@/lib/phone";
import { slugify } from "@/lib/utils";

const createOrgSchema = z.object({
  orgNameBn: z.string().min(2, "Organization name (Bangla) is required."),
  orgNameEn: z.string().min(2, "Organization name (English) is required."),
  adminNameBn: z.string().min(2, "Your name (Bangla) is required."),
  adminNameEn: z.string().min(2, "Your name (English) is required."),
  phone: z.string().min(10, "Valid Bangladeshi phone number is required."),
  password: z.string().min(8, "Password must be at least 8 characters."),
  defaultMonthlyFee: z.coerce.number().min(0).default(500),
});

function generateJoinCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = createOrgSchema.safeParse(body);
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

    // Ensure phone is not already registered
    const { data: existingUser } = await sb
      .from("users")
      .select("id")
      .eq("phone", phone)
      .maybeSingle();
    if (existingUser) {
      return NextResponse.json(
        { error: "This phone number is already registered. Please sign in instead." },
        { status: 409 }
      );
    }

    // Generate unique slug and join code
    const baseSlug = slugify(d.orgNameEn);
    const slug = `${baseSlug}-${Date.now().toString(36)}`;
    let joinCode = generateJoinCode();
    for (let i = 0; i < 5; i++) {
      const { data: taken } = await sb
        .from("organizations")
        .select("id")
        .eq("join_code", joinCode)
        .maybeSingle();
      if (!taken) break;
      joinCode = generateJoinCode();
    }

    // 1. Create the new Organization (tenant)
    const { data: org, error: orgErr } = await sb
      .from("organizations")
      .insert({
        slug,
        name_bn: d.orgNameBn.trim(),
        name_en: d.orgNameEn.trim(),
        join_code: joinCode,
        phone,
        default_monthly_fee: d.defaultMonthlyFee,
        plan: "free",
        status: "active",
      })
      .select("id, join_code")
      .single();

    if (orgErr || !org) {
      return NextResponse.json(
        { error: orgErr?.message || "Failed to create organization." },
        { status: 400 }
      );
    }

    // 2. Create founder Super Admin user (active immediately!)
    const { data: adminUser, error: uErr } = await sb
      .from("users")
      .insert({
        organization_id: org.id,
        phone,
        full_name_bn: d.adminNameBn.trim(),
        full_name_en: d.adminNameEn.trim(),
        password_hash: hashPassword(d.password),
        status: "active",
        language: "bn",
      })
      .select("id")
      .single();

    if (uErr || !adminUser) {
      await sb.from("organizations").delete().eq("id", org.id);
      return NextResponse.json(
        { error: uErr?.message || "Failed to create admin user." },
        { status: 400 }
      );
    }

    const { data: superRole } = await sb
      .from("roles")
      .select("id")
      .eq("name", "super_admin")
      .single();
    if (superRole) {
      await sb.from("user_roles").insert({
        user_id: adminUser.id,
        role_id: superRole.id,
      });
    }

    // 3. Provision default member record for the founder
    const membershipId = `${joinCode}-001`;
    await sb.from("members").insert({
      organization_id: org.id,
      user_id: adminUser.id,
      membership_id: membershipId,
      full_name_bn: d.adminNameBn.trim(),
      full_name_en: d.adminNameEn.trim(),
      designation_bn: "প্রধান প্রশাসক",
      designation_en: "Founder / Admin",
      phone,
      joining_date: new Date().toISOString().slice(0, 10),
      membership_category: "life",
      status: "active",
    });

    // 4. Sign the founder straight into their new Admin Dashboard
    await createSession(Number(adminUser.id), {
      ip: req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null,
      userAgent: req.headers.get("user-agent") || null,
    });

    await logAudit({
      action: "ORGANIZATION_CREATED",
      entityType: "organization",
      entityId: org.id,
      details: { orgNameEn: d.orgNameEn, joinCode, founderPhone: phone },
    });

    return NextResponse.json(
      { ok: true, organizationId: org.id, joinCode: org.join_code, redirectTo: "/admin" },
      { status: 201 }
    );
  } catch (err) {
    console.error("Create org error:", err);
    return NextResponse.json({ error: "Unable to create organization right now." }, { status: 500 });
  }
}

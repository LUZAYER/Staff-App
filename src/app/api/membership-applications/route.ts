import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase";
import { createNotification, requireApiRole } from "@/lib/auth";
import { generateRefCode } from "@/lib/utils";
import { isValidBdPhone, normalizePhone } from "@/lib/phone";

const appSchema = z.object({
  fullNameBn: z.string().min(2),
  fullNameEn: z.string().min(2),
  guardianName: z.string().optional().nullable(),
  employeeId: z.string().optional().nullable(),
  designation: z.string().optional().nullable(),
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
  const auth = await requireApiRole(["super_admin", "admin", "committee_member"]);
  if (auth.error) return auth.error;
  const { data } = await getSupabaseAdmin()
    .from("membership_applications")
    .select("*, departments(name_bn, name_en)")
    .order("created_at", { ascending: false });
  return NextResponse.json({ items: data || [] });
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const parsed = appSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Please complete all required fields." }, { status: 400 });
  }
  const d = parsed.data;
  const phone = normalizePhone(d.phone);
  if (!isValidBdPhone(phone)) {
    return NextResponse.json({ error: "Please provide a valid Bangladeshi phone number." }, { status: 400 });
  }

  const appCode = generateRefCode("APP");
  const sb = getSupabaseAdmin();
  const { data: inserted, error } = await sb
    .from("membership_applications")
    .insert({
      app_code: appCode,
      full_name_bn: d.fullNameBn,
      full_name_en: d.fullNameEn,
      guardian_name: d.guardianName || null,
      employee_id: d.employeeId || null,
      designation: d.designation,
      department_id: d.departmentId || null,
      workplace: d.workplace || null,
      phone,
      present_address: d.presentAddress || null,
      permanent_address: d.permanentAddress || null,
      nominee_name: d.nomineeName || null,
      nominee_relation: d.nomineeRelation || null,
      emergency_contact: d.emergencyContact || null,
      status: "submitted",
    })
    .select("id")
    .single();

  if (error || !inserted) return NextResponse.json({ error: error?.message || "Failed" }, { status: 400 });

  await createNotification({
    type: "system",
    titleBn: `নতুন সদস্যপদ আবেদন (${appCode})`,
    titleEn: `New Membership Application (${appCode})`,
    messageBn: `${d.fullNameBn} (${phone}) সদস্যপদের জন্য আবেদন করেছেন।`,
    messageEn: `${d.fullNameEn} (${phone}) submitted a membership application.`,
    linkUrl: "/admin/members",
    isBroadcast: false,
  });

  return NextResponse.json({ id: inserted.id, appCode }, { status: 201 });
}

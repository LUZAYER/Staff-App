import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase";
import { logAudit, requireApiRole } from "@/lib/auth";
import { assignCurrentMonthDepositForMember } from "@/lib/finance";
import { isValidBdPhone, normalizePhone } from "@/lib/phone";

const memberSchema = z.object({
  fullNameBn: z.string().min(2),
  fullNameEn: z.string().min(2),
  guardianName: z.string().optional().nullable(),
  employeeId: z.string().optional().nullable(),
  designationBn: z.string().optional().nullable(),
  designationEn: z.string().optional().nullable(),
  departmentId: z.coerce.number().int().positive().optional().nullable(),
  workplace: z.string().optional().nullable(),
  phone: z.string().min(10),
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
});

export async function GET(req: NextRequest) {
  const auth = await requireApiRole(["super_admin", "admin", "committee_member", "accountant"]);
  if (auth.error) return auth.error;

  const sb = getSupabaseAdmin();
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim();
  const status = searchParams.get("status") || "";
  const departmentId = searchParams.get("departmentId") || "";

  let query = sb
    .from("members")
    .select("*, departments(name_bn, name_en)")
    .is("deleted_at", null);

  if (status && status !== "all") query = query.eq("status", status);
  if (departmentId && departmentId !== "all") query = query.eq("department_id", Number(departmentId));
  if (q) {
    query = query.or(
      `full_name_bn.ilike.%${q}%,full_name_en.ilike.%${q}%,membership_id.ilike.%${q}%,phone.ilike.%${q}%,employee_id.ilike.%${q}%`
    );
  }

  const [{ data: rawMembers }, { data: departments }, { data: roleAssignments }, { data: usersStatus }] = await Promise.all([
    query.order("id", { ascending: false }),
    sb.from("departments").select("id, code, name_bn, name_en").eq("is_active", true).order("name_en"),
    sb.from("user_roles").select("user_id, roles(name)"),
    sb.from("users").select("id, status"),
  ]);

  const roleMap = new Map<number, string>();
  for (const ra of roleAssignments || []) {
    const r = Array.isArray(ra.roles) ? ra.roles[0] : ra.roles;
    if (r?.name) roleMap.set(Number(ra.user_id), String(r.name));
  }

  const statusMap = new Map<number, string>();
  for (const u of usersStatus || []) {
    statusMap.set(Number(u.id), String(u.status));
  }

  const items = (rawMembers || []).map((m) => {
    const dept = Array.isArray(m.departments) ? m.departments[0] : m.departments;
    return {
      ...m,
      department_name_bn: dept?.name_bn ?? null,
      department_name_en: dept?.name_en ?? null,
      role: m.user_id ? roleMap.get(Number(m.user_id)) || "member" : null,
      user_status: m.user_id ? statusMap.get(Number(m.user_id)) || "active" : null,
    };
  });

  return NextResponse.json({ items, departments: departments || [] });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiRole(["super_admin", "admin"]);
  if (auth.error) return auth.error;

  const body = await req.json();
  const parsed = memberSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid member payload" }, { status: 400 });
  }

  const d = parsed.data;
  const phone = normalizePhone(d.phone);
  if (!isValidBdPhone(phone)) {
    return NextResponse.json({ error: "Please provide a valid Bangladeshi phone number." }, { status: 400 });
  }

  const sb = getSupabaseAdmin();
  const { count } = await sb.from("members").select("*", { count: "exact", head: true });
  const membershipId = `SKS-${new Date().getFullYear()}-${String((count ?? 0) + 1).padStart(3, "0")}`;

  const { data: inserted, error } = await sb
    .from("members")
    .insert({
      membership_id: membershipId,
      employee_id: d.employeeId || null,
      full_name_bn: d.fullNameBn,
      full_name_en: d.fullNameEn,
      guardian_name: d.guardianName || null,
      designation_bn: d.designationBn || null,
      designation_en: d.designationEn || null,
      department_id: d.departmentId || null,
      workplace: d.workplace || null,
      phone,
      present_address: d.presentAddress || null,
      permanent_address: d.permanentAddress || null,
      joining_date: d.joiningDate,
      membership_category: d.membershipCategory,
      status: d.status,
      emergency_contact_name: d.emergencyContactName || null,
      emergency_contact_phone: d.emergencyContactPhone || null,
      nominee_name: d.nomineeName || null,
      nominee_relation: d.nomineeRelation || null,
      nominee_phone: d.nomineePhone || null,
    })
    .select("id")
    .single();

  if (error || !inserted) {
    return NextResponse.json({ error: error?.message || "Failed to create member" }, { status: 400 });
  }

  let assignedDeposit: { periodMonth: string; amount: number } | null = null;
  if (d.status === "active") {
    const joinMonth = /^\d{4}-\d{2}/.test(d.joiningDate) ? d.joiningDate.slice(0, 7) : undefined;
    assignedDeposit = await assignCurrentMonthDepositForMember({
      memberId: Number(inserted.id),
      periodMonth: joinMonth,
    });
  }

  await logAudit({
    actor: auth.user,
    action: "MEMBER_CREATED",
    entityType: "member",
    entityId: inserted.id,
    details: { membershipId, assignedDeposit },
  });
  return NextResponse.json({ id: inserted.id, membershipId, assignedDeposit }, { status: 201 });
}

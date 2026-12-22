import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { logAudit, requireApiRole } from "@/lib/auth";
import { csvEscape } from "@/lib/utils";

export async function GET() {
  const auth = await requireApiRole(["super_admin", "admin", "accountant"]);
  if (auth.error) return auth.error;

  const { data } = await getSupabaseAdmin()
    .from("members")
    .select("membership_id, employee_id, full_name_en, full_name_bn, designation_en, phone, joining_date, membership_category, status, departments(name_en)")
    .is("deleted_at", null)
    .order("membership_id", { ascending: true });

  const rows = data || [];
  const headers = ["Membership ID", "Employee ID", "Name (EN)", "Name (BN)", "Designation", "Department", "Phone", "Joining Date", "Category", "Status"];
  const csvLines = [
    headers.map(csvEscape).join(","),
    ...rows.map((r) => {
      const dept = Array.isArray(r.departments) ? r.departments[0] : r.departments;
      return [r.membership_id, r.employee_id, r.full_name_en, r.full_name_bn, r.designation_en, dept?.name_en ?? "", r.phone, r.joining_date, r.membership_category, r.status]
        .map(csvEscape)
        .join(",");
    }),
  ];

  await logAudit({ actor: auth.user, action: "MEMBERS_EXPORTED_CSV", entityType: "member", details: { count: rows.length } });
  return new NextResponse("\uFEFF" + csvLines.join("\n"), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="sks-members.csv"' },
  });
}

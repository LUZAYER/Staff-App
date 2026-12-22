import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { logAudit, requireApiRole } from "@/lib/auth";
import { csvEscape } from "@/lib/utils";

export async function GET() {
  const auth = await requireApiRole(["super_admin", "admin", "accountant"]);
  if (auth.error) return auth.error;

  const rows = getDb()
    .prepare(
      `SELECT m.membership_id, m.employee_id, m.full_name_en, m.full_name_bn,
              m.designation_en, d.name_en AS department, m.phone, m.email,
              m.joining_date, m.membership_category, m.status
       FROM members m
       LEFT JOIN departments d ON d.id = m.department_id
       WHERE m.deleted_at IS NULL
       ORDER BY m.membership_id ASC`
    )
    .all() as Array<Record<string, unknown>>;

  const headers = [
    "Membership ID",
    "Employee ID",
    "Name (EN)",
    "Name (BN)",
    "Designation",
    "Department",
    "Phone",
    "Email",
    "Joining Date",
    "Category",
    "Status",
  ];

  const csvLines = [
    headers.map(csvEscape).join(","),
    ...rows.map((r) =>
      [
        r.membership_id,
        r.employee_id,
        r.full_name_en,
        r.full_name_bn,
        r.designation_en,
        r.department,
        r.phone,
        r.email,
        r.joining_date,
        r.membership_category,
        r.status,
      ]
        .map(csvEscape)
        .join(",")
    ),
  ];

  logAudit({
    actor: auth.user,
    action: "MEMBERS_EXPORTED_CSV",
    entityType: "member",
    details: { count: rows.length },
  });

  return new NextResponse("\uFEFF" + csvLines.join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="sks-members.csv"',
    },
  });
}

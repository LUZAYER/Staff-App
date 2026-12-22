import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { logAudit, requireApiRole } from "@/lib/auth";
import { getMemberFinancialSummary } from "@/lib/finance";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiRole(["super_admin", "admin", "committee_member", "accountant"]);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const memberId = Number(id);
  const db = getDb();

  const member = db
    .prepare(
      `SELECT m.*, d.name_bn AS department_name_bn, d.name_en AS department_name_en
       FROM members m
       LEFT JOIN departments d ON d.id = m.department_id
       WHERE m.id = ? AND m.deleted_at IS NULL`
    )
    .get(memberId);

  if (!member) {
    return NextResponse.json({ error: "Member not found" }, { status: 404 });
  }

  const finance = getMemberFinancialSummary(memberId);
  const transactions = db
    .prepare(
      `SELECT t.*, c.name_bn AS category_name_bn, c.name_en AS category_name_en
       FROM transactions t
       INNER JOIN transaction_categories c ON c.id = t.category_id
       WHERE t.member_id = ?
       ORDER BY t.tx_date DESC, t.id DESC LIMIT 20`
    )
    .all(memberId);

  const contributions = db
    .prepare(
      `SELECT * FROM member_contributions WHERE member_id = ? ORDER BY period_month DESC LIMIT 24`
    )
    .all(memberId);

  return NextResponse.json({ member, finance, transactions, contributions });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiRole(["super_admin", "admin"]);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const memberId = Number(id);
  const db = getDb();
  const existing = db.prepare(`SELECT * FROM members WHERE id = ? AND deleted_at IS NULL`).get(memberId) as Record<string, string | number | null> | undefined;
  if (!existing) {
    return NextResponse.json({ error: "Member not found" }, { status: 404 });
  }

  const body = await req.json();
  db.prepare(
    `UPDATE members SET
       full_name_bn = ?, full_name_en = ?, designation_bn = ?, designation_en = ?,
       department_id = ?, workplace = ?, phone = ?, email = ?,
       present_address = ?, permanent_address = ?, membership_category = ?, status = ?,
       emergency_contact_name = ?, emergency_contact_phone = ?,
       nominee_name = ?, nominee_relation = ?, nominee_phone = ?,
       updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    body.fullNameBn ?? existing.full_name_bn,
    body.fullNameEn ?? existing.full_name_en,
    body.designationBn ?? existing.designation_bn,
    body.designationEn ?? existing.designation_en,
    body.departmentId ? Number(body.departmentId) : existing.department_id,
    body.workplace ?? existing.workplace,
    body.phone ?? existing.phone,
    body.email ?? existing.email,
    body.presentAddress ?? existing.present_address,
    body.permanentAddress ?? existing.permanent_address,
    body.membershipCategory ?? existing.membership_category,
    body.status ?? existing.status,
    body.emergencyContactName ?? existing.emergency_contact_name,
    body.emergencyContactPhone ?? existing.emergency_contact_phone,
    body.nomineeName ?? existing.nominee_name,
    body.nomineeRelation ?? existing.nominee_relation,
    body.nomineePhone ?? existing.nominee_phone,
    memberId
  );

  logAudit({
    actor: auth.user,
    action: "MEMBER_UPDATED",
    entityType: "member",
    entityId: memberId,
    details: { status: body.status ?? existing.status },
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiRole(["super_admin"]);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const memberId = Number(id);
  getDb()
    .prepare(`UPDATE members SET deleted_at = datetime('now'), status = 'inactive' WHERE id = ?`)
    .run(memberId);

  logAudit({
    actor: auth.user,
    action: "MEMBER_SOFT_DELETED",
    entityType: "member",
    entityId: memberId,
  });

  return NextResponse.json({ ok: true });
}

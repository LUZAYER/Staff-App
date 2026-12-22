import { NextRequest, NextResponse } from "next/server";
import { ensureBootstrapped } from "@/lib/bootstrap";
import { getDb } from "@/lib/db";
import { logAudit, requireApiRole } from "@/lib/auth";

export async function GET() {
  ensureBootstrapped();
  const items = getDb()
    .prepare(`SELECT * FROM committee_members WHERE is_active = 1 ORDER BY display_order ASC, id ASC`)
    .all();
  return NextResponse.json({ items });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiRole(["super_admin", "admin"]);
  if (auth.error) return auth.error;

  const body = await req.json();
  if (!body.fullNameBn || !body.fullNameEn || !body.positionBn || !body.positionEn) {
    return NextResponse.json({ error: "Name and position in BN/EN are required." }, { status: 400 });
  }

  const res = getDb()
    .prepare(
      `INSERT INTO committee_members (full_name_bn, full_name_en, position_bn, position_en, department_bn, department_en, phone, email, term_label, display_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      body.fullNameBn,
      body.fullNameEn,
      body.positionBn,
      body.positionEn,
      body.departmentBn || null,
      body.departmentEn || null,
      body.phone || null,
      body.email || null,
      body.termLabel || "2025-2027",
      Number(body.displayOrder || 10)
    );

  logAudit({
    actor: auth.user,
    action: "COMMITTEE_MEMBER_ADDED",
    entityType: "committee_member",
    entityId: Number(res.lastInsertRowid),
    details: { name: body.fullNameEn, position: body.positionEn },
  });

  return NextResponse.json({ id: Number(res.lastInsertRowid) }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireApiRole(["super_admin", "admin"]);
  if (auth.error) return auth.error;
  const { searchParams } = new URL(req.url);
  const id = Number(searchParams.get("id"));
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
  getDb().prepare(`UPDATE committee_members SET is_active = 0 WHERE id = ?`).run(id);
  logAudit({ actor: auth.user, action: "COMMITTEE_MEMBER_REMOVED", entityType: "committee_member", entityId: id });
  return NextResponse.json({ ok: true });
}

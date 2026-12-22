import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { logAudit, requireApiRole } from "@/lib/auth";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiRole(["super_admin", "admin", "committee_member"]);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const eventId = Number(id);
  const body = await req.json();
  const db = getDb();

  const existing = db.prepare(`SELECT * FROM events WHERE id = ?`).get(eventId) as Record<string, unknown> | undefined;
  if (!existing) {
    return NextResponse.json({ error: "Event not found" }, { status: 404 });
  }

  db.prepare(
    `UPDATE events SET status = ?, updated_at = datetime('now') WHERE id = ?`
  ).run(body.status ?? existing.status, eventId);

  logAudit({
    actor: auth.user,
    action: "EVENT_UPDATED",
    entityType: "event",
    entityId: eventId,
    details: { status: body.status },
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiRole(["super_admin", "admin"]);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const eventId = Number(id);
  getDb().prepare(`DELETE FROM events WHERE id = ?`).run(eventId);

  logAudit({
    actor: auth.user,
    action: "EVENT_DELETED",
    entityType: "event",
    entityId: eventId,
  });

  return NextResponse.json({ ok: true });
}

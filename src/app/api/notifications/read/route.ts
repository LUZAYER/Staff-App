import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireApiAuth } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;

  const body = await req.json().catch(() => ({}));
  const db = getDb();

  if (body.all) {
    db.prepare(
      `UPDATE notification_recipients SET is_read = 1, read_at = datetime('now')
       WHERE user_id = ? AND is_read = 0`
    ).run(auth.user.id);
  } else if (body.notificationId) {
    db.prepare(
      `UPDATE notification_recipients SET is_read = 1, read_at = datetime('now')
       WHERE user_id = ? AND notification_id = ?`
    ).run(auth.user.id, Number(body.notificationId));
  }

  return NextResponse.json({ ok: true });
}

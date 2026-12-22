import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireApiAuth } from "@/lib/auth";

export async function GET() {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;

  const items = getDb()
    .prepare(
      `SELECT n.*, nr.is_read, nr.read_at
       FROM notification_recipients nr
       INNER JOIN notifications n ON n.id = nr.notification_id
       WHERE nr.user_id = ?
       ORDER BY n.created_at DESC
       LIMIT 50`
    )
    .all(auth.user.id);

  const unreadRow = getDb()
    .prepare(
      `SELECT COUNT(*) AS cnt FROM notification_recipients WHERE user_id = ? AND is_read = 0`
    )
    .get(auth.user.id) as { cnt: number };

  return NextResponse.json({ items, unreadCount: unreadRow.cnt });
}

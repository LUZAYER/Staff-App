import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { requireApiAuth } from "@/lib/auth";

export async function GET() {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;

  const sb = getSupabaseAdmin();
  const { data } = await sb
    .from("notification_recipients")
    .select("is_read, read_at, notifications(*)")
    .eq("user_id", auth.user.id)
    .limit(50);

  const items = (data || [])
    .map((r: { is_read: boolean; read_at: string | null; notifications: Record<string, unknown> | Record<string, unknown>[] | null }) => {
      const n = Array.isArray(r.notifications) ? r.notifications[0] : r.notifications;
      if (!n) return null;
      return { ...n, is_read: r.is_read ? 1 : 0, read_at: r.read_at };
    })
    .filter(Boolean);

  const unreadCount = items.filter((i) => i && (i as { is_read: number }).is_read === 0).length;
  return NextResponse.json({ items, unreadCount });
}

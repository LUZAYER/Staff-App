import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { requireApiAuth } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;

  const sb = getSupabaseAdmin();
  const { data } = await sb
    .from("notification_recipients")
    .select("is_read, read_at, notifications(*)")
    .eq("user_id", auth.user.id)
    .order("notification_id", { ascending: false })
    .limit(100);

  const items = (data || [])
    .map(
      (r: {
        is_read: boolean;
        read_at: string | null;
        notifications: Record<string, unknown> | Record<string, unknown>[] | null;
      }) => {
        const n = Array.isArray(r.notifications) ? r.notifications[0] : r.notifications;
        if (!n) return null;
        return { ...n, is_read: r.is_read ? 1 : 0, read_at: r.read_at };
      }
    )
    .filter((i): i is Record<string, unknown> & { is_read: number; read_at: string | null } => Boolean(i))
    .sort((a, b) => {
      const ta = new Date(String(a.created_at || 0)).getTime();
      const tb = new Date(String(b.created_at || 0)).getTime();
      if (tb !== ta) return tb - ta;
      return Number(b.id || 0) - Number(a.id || 0);
    })
    .slice(0, 50);

  const unreadCount = items.filter((i) => i.is_read === 0).length;
  return NextResponse.json(
    { items, unreadCount },
    {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
      },
    }
  );
}

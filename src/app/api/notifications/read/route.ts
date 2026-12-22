import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { requireApiAuth } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;

  const body = await req.json().catch(() => ({}));
  const sb = getSupabaseAdmin();
  const now = new Date().toISOString();

  if (body.all) {
    await sb
      .from("notification_recipients")
      .update({ is_read: true, read_at: now })
      .eq("user_id", auth.user.id)
      .eq("is_read", false);
  } else if (body.notificationId) {
    await sb
      .from("notification_recipients")
      .update({ is_read: true, read_at: now })
      .eq("user_id", auth.user.id)
      .eq("notification_id", Number(body.notificationId));
  }

  return NextResponse.json({ ok: true });
}

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase";
import {
  hashPassword,
  logAudit,
  requireApiAuth,
  verifyPassword,
} from "@/lib/auth";

const passwordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8, "Password must be at least 8 characters."),
});

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;

  const body = await req.json();
  const parsed = passwordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid input" },
      { status: 400 }
    );
  }

  const sb = getSupabaseAdmin();
  const { data: row } = await sb
    .from("users")
    .select("password_hash")
    .eq("id", auth.user.id)
    .maybeSingle();

  if (!row || !verifyPassword(parsed.data.currentPassword, row.password_hash)) {
    return NextResponse.json(
      { error: "Current password is incorrect." },
      { status: 400 }
    );
  }

  await sb
    .from("users")
    .update({ password_hash: hashPassword(parsed.data.newPassword), updated_at: new Date().toISOString() })
    .eq("id", auth.user.id);

  await logAudit({
    actor: auth.user,
    action: "AUTH_PASSWORD_CHANGED",
    entityType: "user",
    entityId: auth.user.id,
  });

  return NextResponse.json({ ok: true });
}

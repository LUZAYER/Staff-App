import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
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

  const db = getDb();
  const row = db
    .prepare(`SELECT password_hash FROM users WHERE id = ?`)
    .get(auth.user.id) as { password_hash: string } | undefined;

  if (!row || !verifyPassword(parsed.data.currentPassword, row.password_hash)) {
    return NextResponse.json(
      { error: "Current password is incorrect." },
      { status: 400 }
    );
  }

  db.prepare(
    `UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?`
  ).run(hashPassword(parsed.data.newPassword), auth.user.id);

  logAudit({
    actor: auth.user,
    action: "AUTH_PASSWORD_CHANGED",
    entityType: "user",
    entityId: auth.user.id,
  });

  return NextResponse.json({ ok: true });
}

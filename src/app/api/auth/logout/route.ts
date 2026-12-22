import { NextResponse } from "next/server";
import { destroySession, getCurrentUser, logAudit } from "@/lib/auth";

export async function POST() {
  const user = await getCurrentUser();
  await destroySession();
  if (user) {
    logAudit({
      actor: user,
      action: "AUTH_LOGOUT",
      entityType: "user",
      entityId: user.id,
    });
  }
  return NextResponse.json({ ok: true });
}

import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const lang = body?.lang === "en" ? "en" : "bn";

  const cookieStore = await cookies();
  cookieStore.set("sks_lang", lang, {
    path: "/",
    maxAge: 365 * 24 * 60 * 60,
    sameSite: "lax",
  });

  const user = await getCurrentUser();
  if (user) {
    getDb()
      .prepare(`UPDATE users SET language = ? WHERE id = ?`)
      .run(lang, user.id);
  }

  return NextResponse.json({ lang });
}

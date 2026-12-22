import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getCurrentUser } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase";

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
    await getSupabaseAdmin().from("users").update({ language: lang }).eq("id", user.id);
  }

  return NextResponse.json({ lang });
}

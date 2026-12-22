import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase";
import { requireApiRole } from "@/lib/auth";
import { isValidBdPhone, normalizePhone } from "@/lib/phone";

const contactSchema = z.object({
  name: z.string().min(2),
  phone: z.string().min(10),
  subject: z.string().min(2),
  message: z.string().min(5),
});

export async function GET() {
  const auth = await requireApiRole(["super_admin", "admin"]);
  if (auth.error) return auth.error;
  const { data } = await getSupabaseAdmin()
    .from("contact_messages")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);
  return NextResponse.json({ items: data || [] });
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const parsed = contactSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid message fields" },
      { status: 400 }
    );
  }
  const d = parsed.data;
  const phone = normalizePhone(d.phone);
  if (!isValidBdPhone(phone)) {
    return NextResponse.json(
      { error: "Please provide a valid Bangladeshi phone number." },
      { status: 400 }
    );
  }

  await getSupabaseAdmin().from("contact_messages").insert({
    name: d.name,
    phone,
    subject: d.subject,
    message: d.message,
  });

  return NextResponse.json({ ok: true }, { status: 201 });
}

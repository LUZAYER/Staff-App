import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ensureBootstrapped } from "@/lib/bootstrap";
import { getDb } from "@/lib/db";
import { requireApiRole } from "@/lib/auth";
import { isValidBdPhone, normalizePhone } from "@/lib/phone";

const contactSchema = z.object({
  name: z.string().min(2),
  phone: z.string().min(10),
  subject: z.string().min(2),
  message: z.string().min(5),
});

export async function GET() {
  ensureBootstrapped();
  const auth = await requireApiRole(["super_admin", "admin"]);
  if (auth.error) return auth.error;
  const rows = getDb()
    .prepare(`SELECT * FROM contact_messages ORDER BY created_at DESC LIMIT 100`)
    .all();
  return NextResponse.json({ items: rows });
}

export async function POST(req: NextRequest) {
  ensureBootstrapped();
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

  getDb()
    .prepare(
      `INSERT INTO contact_messages (name, email, phone, subject, message) VALUES (?, '', ?, ?, ?)`
    )
    .run(d.name, phone, d.subject, d.message);

  return NextResponse.json({ ok: true }, { status: 201 });
}

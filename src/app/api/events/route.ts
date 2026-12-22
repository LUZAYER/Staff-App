import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ensureBootstrapped } from "@/lib/bootstrap";
import { getDb } from "@/lib/db";
import { createNotification, logAudit, requireApiRole } from "@/lib/auth";

const eventSchema = z.object({
  titleBn: z.string().min(2),
  titleEn: z.string().min(2),
  eventType: z.enum([
    "general_meeting",
    "committee_meeting",
    "welfare_program",
    "social_event",
    "training",
    "other",
  ]),
  descriptionBn: z.string().min(2),
  descriptionEn: z.string().min(2),
  agendaBn: z.string().optional().nullable(),
  agendaEn: z.string().optional().nullable(),
  locationBn: z.string().min(2),
  locationEn: z.string().min(2),
  startAt: z.string().min(10),
  endAt: z.string().optional().nullable(),
  isPublic: z.boolean().default(true),
  status: z.enum(["upcoming", "ongoing", "completed", "cancelled"]).default("upcoming"),
});

export async function GET() {
  ensureBootstrapped();
  const items = getDb()
    .prepare(`SELECT * FROM events ORDER BY start_at ASC`)
    .all();
  return NextResponse.json({ items });
}

export async function POST(req: NextRequest) {
  ensureBootstrapped();
  const auth = await requireApiRole(["super_admin", "admin", "committee_member"]);
  if (auth.error) return auth.error;

  const body = await req.json();
  const parsed = eventSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid event data" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const res = getDb()
    .prepare(
      `INSERT INTO events
       (title_bn, title_en, event_type, description_bn, description_en, agenda_bn, agenda_en,
        location_bn, location_en, start_at, end_at, is_public, status, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      d.titleBn,
      d.titleEn,
      d.eventType,
      d.descriptionBn,
      d.descriptionEn,
      d.agendaBn || null,
      d.agendaEn || null,
      d.locationBn,
      d.locationEn,
      d.startAt,
      d.endAt || null,
      d.isPublic ? 1 : 0,
      d.status,
      auth.user.id
    );

  const eventId = Number(res.lastInsertRowid);

  if (d.isPublic && d.status === "upcoming") {
    createNotification({
      type: d.eventType.includes("meeting") ? "meeting" : "event",
      titleBn: d.titleBn,
      titleEn: d.titleEn,
      messageBn: `${d.locationBn} • ${d.descriptionBn}`,
      messageEn: `${d.locationEn} • ${d.descriptionEn}`,
      linkUrl: "/events",
      isBroadcast: true,
      createdBy: auth.user.id,
    });
  }

  logAudit({
    actor: auth.user,
    action: "EVENT_CREATED",
    entityType: "event",
    entityId: eventId,
    details: { titleEn: d.titleEn, startAt: d.startAt },
  });

  return NextResponse.json({ id: eventId }, { status: 201 });
}

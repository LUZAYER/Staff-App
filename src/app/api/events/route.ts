import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase";
import { createNotification, logAudit, requireApiAuth, requireApiRole } from "@/lib/auth";

const eventSchema = z.object({
  titleBn: z.string().min(2),
  titleEn: z.string().min(2),
  eventType: z.enum(["general_meeting", "committee_meeting", "welfare_program", "social_event", "training", "other"]),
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
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;
  const { data } = await getSupabaseAdmin()
    .from("events")
    .select("*")
    .eq("organization_id", auth.user.organizationId)
    .order("start_at", { ascending: true });
  return NextResponse.json({ items: data || [] });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiRole(["super_admin", "admin", "committee_member"]);
  if (auth.error) return auth.error;

  const body = await req.json();
  const parsed = eventSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid event data" }, { status: 400 });
  }

  const d = parsed.data;
  const { data: inserted, error } = await getSupabaseAdmin()
    .from("events")
    .insert({
      organization_id: auth.user.organizationId,
      title_bn: d.titleBn,
      title_en: d.titleEn,
      event_type: d.eventType,
      description_bn: d.descriptionBn,
      description_en: d.descriptionEn,
      agenda_bn: d.agendaBn || null,
      agenda_en: d.agendaEn || null,
      location_bn: d.locationBn,
      location_en: d.locationEn,
      start_at: d.startAt,
      end_at: d.endAt || null,
      is_public: d.isPublic,
      status: d.status,
      created_by: auth.user.id,
    })
    .select("id")
    .single();

  if (error || !inserted) {
    return NextResponse.json({ error: error?.message || "Failed to create event" }, { status: 400 });
  }

  if (d.isPublic && d.status === "upcoming") {
    await createNotification({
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

  await logAudit({ actor: auth.user, action: "EVENT_CREATED", entityType: "event", entityId: inserted.id, details: { titleEn: d.titleEn } });
  return NextResponse.json({ id: inserted.id }, { status: 201 });
}

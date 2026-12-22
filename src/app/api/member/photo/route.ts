import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { logAudit, requireApiAuth } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;

  if (!auth.user.memberId) {
    return NextResponse.json(
      { error: "Only registered members can upload a profile photo." },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const photoDataUrl = String(body?.photoUrl || "");

    // Allow clearing or validated compressed image data URLs (max ~350KB)
    if (photoDataUrl) {
      if (!/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(photoDataUrl)) {
        return NextResponse.json(
          { error: "Invalid image format. Please choose a JPG, PNG, or WEBP image." },
          { status: 400 }
        );
      }
      if (photoDataUrl.length > 480_000) {
        return NextResponse.json(
          { error: "Image is too large after compression. Please try a smaller photo." },
          { status: 400 }
        );
      }
    }

    const sb = getSupabaseAdmin();
    const { error } = await sb
      .from("members")
      .update({ photo_url: photoDataUrl || null, updated_at: new Date().toISOString() })
      .eq("id", auth.user.memberId);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    await logAudit({
      actor: auth.user,
      action: "MEMBER_PHOTO_UPDATED",
      entityType: "member",
      entityId: auth.user.memberId,
    });

    return NextResponse.json({ ok: true, photoUrl: photoDataUrl || null });
  } catch {
    return NextResponse.json({ error: "Failed to save profile photo." }, { status: 500 });
  }
}

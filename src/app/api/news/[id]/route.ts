import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { createNotification, hasRole, logAudit, requireApiAuth, requireApiRole } from "@/lib/auth";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;
  const user = auth.user;

  const { id } = await context.params;
  const sb = getSupabaseAdmin();
  const isNumeric = /^\d+$/.test(id);
  const { data: post } = await sb
    .from("news_posts")
    .select("*, news_categories(slug, name_bn, name_en)")
    .eq(isNumeric ? "id" : "slug", isNumeric ? Number(id) : id)
    .maybeSingle();

  if (!post) return NextResponse.json({ error: "Post not found" }, { status: 404 });
  if (post.status !== "published" && !hasRole(user, ["super_admin", "admin", "committee_member"])) {
    return NextResponse.json({ error: "Post not found" }, { status: 404 });
  }

  const { data: attachments } = await sb
    .from("post_attachments")
    .select("id, original_name, mime_type, file_size, attachment_type, created_at")
    .eq("post_id", post.id);

  return NextResponse.json({ post, attachments: attachments || [] });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiRole(["super_admin", "admin"]);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const postId = Number(id);
  const body = await req.json();
  const sb = getSupabaseAdmin();

  const { data: before } = await sb
    .from("news_posts")
    .select("slug, status, title_bn, title_en, excerpt_bn, excerpt_en, is_urgent")
    .eq("id", postId)
    .maybeSingle();

  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (body.categoryId !== undefined) patch.category_id = Number(body.categoryId);
  if (body.titleBn !== undefined) patch.title_bn = body.titleBn;
  if (body.titleEn !== undefined) patch.title_en = body.titleEn;
  if (body.excerptBn !== undefined) patch.excerpt_bn = body.excerptBn;
  if (body.excerptEn !== undefined) patch.excerpt_en = body.excerptEn;
  if (body.contentBn !== undefined) patch.content_bn = body.contentBn;
  if (body.contentEn !== undefined) patch.content_en = body.contentEn;
  if (body.status !== undefined) {
    patch.status = body.status;
    if (body.status === "published") patch.published_at = new Date().toISOString();
  }
  if (body.isFeatured !== undefined) patch.is_featured = Boolean(body.isFeatured);
  if (body.isPinned !== undefined) patch.is_pinned = Boolean(body.isPinned);
  if (body.isUrgent !== undefined) patch.is_urgent = Boolean(body.isUrgent);

  await sb.from("news_posts").update(patch).eq("id", postId);

  // If transitioning from draft/scheduled/archived -> published, notify ALL active users
  if (body.status === "published" && before && before.status !== "published") {
    await createNotification({
      type: before.is_urgent ? "emergency" : "announcement",
      titleBn: String(body.titleBn ?? before.title_bn),
      titleEn: String(body.titleEn ?? before.title_en),
      messageBn: String(body.excerptBn ?? before.excerpt_bn),
      messageEn: String(body.excerptEn ?? before.excerpt_en),
      linkUrl: `/news/${before.slug}`,
      isBroadcast: true,
      createdBy: auth.user.id,
    });
  }

  await logAudit({ actor: auth.user, action: "NEWS_POST_UPDATED", entityType: "news_post", entityId: postId, details: patch });
  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiRole(["super_admin", "admin"]);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const postId = Number(id);
  await getSupabaseAdmin().from("news_posts").delete().eq("id", postId);
  await logAudit({ actor: auth.user, action: "NEWS_POST_DELETED", entityType: "news_post", entityId: postId });
  return NextResponse.json({ ok: true });
}

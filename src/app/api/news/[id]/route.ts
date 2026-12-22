import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { getCurrentUser, hasRole, logAudit, requireApiRole } from "@/lib/auth";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const sb = getSupabaseAdmin();
  const isNumeric = /^\d+$/.test(id);
  const { data: post } = await sb
    .from("news_posts")
    .select("*, news_categories(slug, name_bn, name_en)")
    .eq(isNumeric ? "id" : "slug", isNumeric ? Number(id) : id)
    .maybeSingle();

  if (!post) return NextResponse.json({ error: "Post not found" }, { status: 404 });
  const user = await getCurrentUser();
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

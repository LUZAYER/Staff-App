import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import {
  getCurrentUser,
  hasRole,
  logAudit,
  requireApiRole,
} from "@/lib/auth";

const updateSchema = z.object({
  categoryId: z.coerce.number().int().positive().optional(),
  titleBn: z.string().min(2).optional(),
  titleEn: z.string().min(2).optional(),
  excerptBn: z.string().min(2).optional(),
  excerptEn: z.string().min(2).optional(),
  contentBn: z.string().min(5).optional(),
  contentEn: z.string().min(5).optional(),
  coverImage: z.string().optional().nullable(),
  status: z.enum(["draft", "scheduled", "published", "archived"]).optional(),
  isFeatured: z.boolean().optional(),
  isPinned: z.boolean().optional(),
  isUrgent: z.boolean().optional(),
  publishedAt: z.string().optional().nullable(),
  expiresAt: z.string().optional().nullable(),
});

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const db = getDb();
  const isNumeric = /^\d+$/.test(id);
  const post = db
    .prepare(
      `SELECT p.*, c.slug AS category_slug, c.name_bn AS category_name_bn, c.name_en AS category_name_en,
              u.full_name_bn AS author_name_bn, u.full_name_en AS author_name_en
       FROM news_posts p
       INNER JOIN news_categories c ON c.id = p.category_id
       LEFT JOIN users u ON u.id = p.author_id
       WHERE ${isNumeric ? "p.id = ?" : "p.slug = ?"}`
    )
    .get(isNumeric ? Number(id) : id) as { id: number; status: string } | undefined;

  if (!post) {
    return NextResponse.json({ error: "Post not found" }, { status: 404 });
  }

  const user = await getCurrentUser();
  if (
    post.status !== "published" &&
    !hasRole(user, ["super_admin", "admin", "committee_member"])
  ) {
    return NextResponse.json({ error: "Post not found" }, { status: 404 });
  }

  const attachments = db
    .prepare(
      `SELECT id, original_name, mime_type, file_size, attachment_type, created_at
       FROM post_attachments WHERE post_id = ?`
    )
    .all(post.id);

  return NextResponse.json({ post, attachments });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiRole(["super_admin", "admin"]);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const postId = Number(id);
  const db = getDb();

  const existing = db
    .prepare(`SELECT * FROM news_posts WHERE id = ?`)
    .get(postId) as Record<string, string | number | null> | undefined;
  if (!existing) {
    return NextResponse.json({ error: "Post not found" }, { status: 404 });
  }

  const body = await req.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid update payload" },
      { status: 400 }
    );
  }
  const d = parsed.data;
  const nextStatus = d.status ?? String(existing.status);
  const publishedAt =
    d.publishedAt !== undefined
      ? d.publishedAt
      : nextStatus === "published" && !existing.published_at
      ? new Date().toISOString()
      : (existing.published_at as string | null);

  db.prepare(
    `UPDATE news_posts SET
       category_id = ?, title_bn = ?, title_en = ?, excerpt_bn = ?, excerpt_en = ?,
       content_bn = ?, content_en = ?, cover_image = ?, status = ?,
       is_featured = ?, is_pinned = ?, is_urgent = ?, published_at = ?, expires_at = ?,
       updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    d.categoryId ?? existing.category_id,
    d.titleBn ?? existing.title_bn,
    d.titleEn ?? existing.title_en,
    d.excerptBn ?? existing.excerpt_bn,
    d.excerptEn ?? existing.excerpt_en,
    d.contentBn ?? existing.content_bn,
    d.contentEn ?? existing.content_en,
    d.coverImage !== undefined ? d.coverImage : existing.cover_image,
    nextStatus,
    d.isFeatured !== undefined ? (d.isFeatured ? 1 : 0) : existing.is_featured,
    d.isPinned !== undefined ? (d.isPinned ? 1 : 0) : existing.is_pinned,
    d.isUrgent !== undefined ? (d.isUrgent ? 1 : 0) : existing.is_urgent,
    publishedAt,
    d.expiresAt !== undefined ? d.expiresAt : existing.expires_at,
    postId
  );

  logAudit({
    actor: auth.user,
    action: "NEWS_POST_UPDATED",
    entityType: "news_post",
    entityId: postId,
    details: { status: nextStatus },
  });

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
  const db = getDb();
  db.prepare(`DELETE FROM news_posts WHERE id = ?`).run(postId);

  logAudit({
    actor: auth.user,
    action: "NEWS_POST_DELETED",
    entityType: "news_post",
    entityId: postId,
  });

  return NextResponse.json({ ok: true });
}

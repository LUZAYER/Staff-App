import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ensureBootstrapped } from "@/lib/bootstrap";
import { getDb } from "@/lib/db";
import {
  createNotification,
  getCurrentUser,
  hasRole,
  logAudit,
  requireApiRole,
} from "@/lib/auth";
import { slugify } from "@/lib/utils";

const postSchema = z.object({
  categoryId: z.coerce.number().int().positive(),
  titleBn: z.string().min(2),
  titleEn: z.string().min(2),
  excerptBn: z.string().min(2),
  excerptEn: z.string().min(2),
  contentBn: z.string().min(5),
  contentEn: z.string().min(5),
  coverImage: z.string().optional().nullable(),
  authorDesignationBn: z.string().optional().nullable(),
  authorDesignationEn: z.string().optional().nullable(),
  status: z.enum(["draft", "scheduled", "published", "archived"]).default("draft"),
  isFeatured: z.boolean().default(false),
  isPinned: z.boolean().default(false),
  isUrgent: z.boolean().default(false),
  publishedAt: z.string().optional().nullable(),
  expiresAt: z.string().optional().nullable(),
});

export async function GET(req: NextRequest) {
  ensureBootstrapped();
  const db = getDb();
  const { searchParams } = new URL(req.url);
  const category = searchParams.get("category") || "";
  const q = (searchParams.get("q") || "").trim();
  const scope = searchParams.get("scope") || "public";
  const page = Math.max(1, Number(searchParams.get("page") || 1));
  const limit = Math.min(50, Math.max(1, Number(searchParams.get("limit") || 10)));
  const offset = (page - 1) * limit;

  const user = await getCurrentUser();
  const canViewAll = scope === "admin" && hasRole(user, ["super_admin", "admin", "committee_member"]);

  const where: string[] = [];
  const params: Array<string | number> = [];

  if (!canViewAll) {
    where.push("p.status = 'published'");
    where.push("(p.expires_at IS NULL OR p.expires_at = '' OR datetime(p.expires_at) >= datetime('now'))");
  }
  if (category && category !== "all") {
    where.push("c.slug = ?");
    params.push(category);
  }
  if (q) {
    where.push("(p.title_bn LIKE ? OR p.title_en LIKE ? OR p.excerpt_bn LIKE ? OR p.excerpt_en LIKE ?)");
    const like = `%${q}%`;
    params.push(like, like, like, like);
  }

  const whereSql = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";

  const totalRow = db
    .prepare(
      `SELECT COUNT(*) AS cnt FROM news_posts p INNER JOIN news_categories c ON c.id = p.category_id ${whereSql}`
    )
    .get(...params) as { cnt: number };

  const items = db
    .prepare(
      `SELECT p.*, c.slug AS category_slug, c.name_bn AS category_name_bn, c.name_en AS category_name_en,
              c.badge_color AS category_color,
              u.full_name_bn AS author_name_bn, u.full_name_en AS author_name_en
       FROM news_posts p
       INNER JOIN news_categories c ON c.id = p.category_id
       LEFT JOIN users u ON u.id = p.author_id
       ${whereSql}
       ORDER BY p.is_pinned DESC, p.is_urgent DESC, COALESCE(p.published_at, p.created_at) DESC
       LIMIT ? OFFSET ?`
    )
    .all(...params, limit, offset);

  const categories = db
    .prepare(`SELECT * FROM news_categories ORDER BY sort_order ASC`)
    .all();

  return NextResponse.json({
    items,
    categories,
    pagination: {
      page,
      limit,
      total: totalRow.cnt,
      totalPages: Math.max(1, Math.ceil(totalRow.cnt / limit)),
    },
  });
}

export async function POST(req: NextRequest) {
  ensureBootstrapped();
  const auth = await requireApiRole(["super_admin", "admin"]);
  if (auth.error) return auth.error;

  const body = await req.json();
  const parsed = postSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid post data" },
      { status: 400 }
    );
  }

  const db = getDb();
  const d = parsed.data;
  const baseSlug = slugify(d.titleEn);
  const existingSlug = db
    .prepare(`SELECT id FROM news_posts WHERE slug = ?`)
    .get(baseSlug);
  const slug = existingSlug ? `${baseSlug}-${Date.now().toString(36)}` : baseSlug;

  const publishedAt =
    d.status === "published"
      ? d.publishedAt || new Date().toISOString()
      : d.status === "scheduled"
      ? d.publishedAt || null
      : null;

  const res = db
    .prepare(
      `INSERT INTO news_posts
       (slug, category_id, title_bn, title_en, excerpt_bn, excerpt_en, content_bn, content_en,
        cover_image, author_id, author_designation_bn, author_designation_en, status,
        is_featured, is_pinned, is_urgent, published_at, expires_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      slug,
      d.categoryId,
      d.titleBn,
      d.titleEn,
      d.excerptBn,
      d.excerptEn,
      d.contentBn,
      d.contentEn,
      d.coverImage || null,
      auth.user.id,
      d.authorDesignationBn || "প্রশাসক",
      d.authorDesignationEn || "Administrator",
      d.status,
      d.isFeatured ? 1 : 0,
      d.isPinned ? 1 : 0,
      d.isUrgent ? 1 : 0,
      publishedAt,
      d.expiresAt || null
    );

  const postId = Number(res.lastInsertRowid);

  if (d.status === "published") {
    createNotification({
      type: d.isUrgent ? "emergency" : "announcement",
      titleBn: d.titleBn,
      titleEn: d.titleEn,
      messageBn: d.excerptBn,
      messageEn: d.excerptEn,
      linkUrl: `/news/${slug}`,
      isBroadcast: true,
      createdBy: auth.user.id,
    });
  }

  logAudit({
    actor: auth.user,
    action: "NEWS_POST_CREATED",
    entityType: "news_post",
    entityId: postId,
    details: { slug, status: d.status, isUrgent: d.isUrgent },
  });

  return NextResponse.json({ id: postId, slug }, { status: 201 });
}

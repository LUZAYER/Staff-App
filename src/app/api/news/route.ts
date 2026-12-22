import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase";
import { createNotification, hasRole, logAudit, requireApiAuth, requireApiRole } from "@/lib/auth";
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
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;
  const user = auth.user;

  const sb = getSupabaseAdmin();
  const { searchParams } = new URL(req.url);
  const category = searchParams.get("category") || "";
  const q = (searchParams.get("q") || "").trim();
  const scope = searchParams.get("scope") || "public";
  const page = Math.max(1, Number(searchParams.get("page") || 1));
  const limit = Math.min(50, Math.max(1, Number(searchParams.get("limit") || 10)));
  const from = (page - 1) * limit;
  const to = from + limit - 1;

  const canViewAll = scope === "admin" && hasRole(user, ["super_admin", "admin", "committee_member"]);

  const { data: categories } = await sb
    .from("news_categories")
    .select("*")
    .order("sort_order", { ascending: true });

  let query = sb
    .from("news_posts")
    .select("*, news_categories!inner(slug, name_bn, name_en, badge_color)", { count: "exact" })
    .eq("organization_id", user.organizationId);

  if (!canViewAll) {
    query = query.eq("status", "published");
  }
  if (category && category !== "all") {
    query = query.eq("news_categories.slug", category);
  }
  if (q) {
    query = query.or(
      `title_bn.ilike.%${q}%,title_en.ilike.%${q}%,excerpt_bn.ilike.%${q}%,excerpt_en.ilike.%${q}%`
    );
  }

  const { data: rawItems, count } = await query
    .order("is_pinned", { ascending: false })
    .order("is_urgent", { ascending: false })
    .order("published_at", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false })
    .range(from, to);

  const items = (rawItems || []).map((p) => {
    const cat = Array.isArray(p.news_categories) ? p.news_categories[0] : p.news_categories;
    return {
      ...p,
      is_pinned: p.is_pinned ? 1 : 0,
      is_featured: p.is_featured ? 1 : 0,
      is_urgent: p.is_urgent ? 1 : 0,
      category_slug: cat?.slug || "",
      category_name_bn: cat?.name_bn || "",
      category_name_en: cat?.name_en || "",
      category_color: cat?.badge_color || "navy",
    };
  });

  const total = count ?? items.length;
  return NextResponse.json({
    items,
    categories: categories || [],
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  });
}

export async function POST(req: NextRequest) {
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

  const sb = getSupabaseAdmin();
  const d = parsed.data;
  const baseSlug = slugify(d.titleEn);
  const { data: existing } = await sb.from("news_posts").select("id").eq("slug", baseSlug).maybeSingle();
  const slug = existing ? `${baseSlug}-${Date.now().toString(36)}` : baseSlug;

  const publishedAt =
    d.status === "published"
      ? d.publishedAt || new Date().toISOString()
      : d.status === "scheduled"
      ? d.publishedAt || null
      : null;

  const { data: inserted, error } = await sb
    .from("news_posts")
    .insert({
      organization_id: auth.user.organizationId,
      slug,
      category_id: d.categoryId,
      title_bn: d.titleBn,
      title_en: d.titleEn,
      excerpt_bn: d.excerptBn,
      excerpt_en: d.excerptEn,
      content_bn: d.contentBn,
      content_en: d.contentEn,
      cover_image: d.coverImage || null,
      author_id: auth.user.id,
      author_designation_bn: d.authorDesignationBn || "প্রশাসক",
      author_designation_en: d.authorDesignationEn || "Administrator",
      status: d.status,
      is_featured: d.isFeatured,
      is_pinned: d.isPinned,
      is_urgent: d.isUrgent,
      published_at: publishedAt,
      expires_at: d.expiresAt || null,
    })
    .select("id")
    .single();

  if (error || !inserted) {
    return NextResponse.json({ error: error?.message || "Failed to create post" }, { status: 400 });
  }

  if (d.status === "published") {
    await createNotification({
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

  await logAudit({
    actor: auth.user,
    action: "NEWS_POST_CREATED",
    entityType: "news_post",
    entityId: inserted.id,
    details: { slug, status: d.status, isUrgent: d.isUrgent },
  });

  return NextResponse.json({ id: inserted.id, slug }, { status: 201 });
}

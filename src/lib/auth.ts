import crypto from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getSupabaseAdmin } from "./supabase";
import type { Lang } from "./utils";

export type RoleName =
  | "super_admin"
  | "admin"
  | "committee_member"
  | "accountant"
  | "member";

export const ADMIN_ROLES: RoleName[] = [
  "super_admin",
  "admin",
  "committee_member",
  "accountant",
];

export interface AuthUser {
  id: number;
  email: string;
  phone: string | null;
  fullNameBn: string;
  fullNameEn: string;
  status: string;
  language: Lang;
  roles: RoleName[];
  memberId: number | null;
  membershipId: string | null;
  organizationId: number;
  organizationNameBn: string;
  organizationNameEn: string;
  organizationJoinCode: string;
  organizationPlan: string;
}

const COOKIE_NAME = process.env.SESSION_COOKIE_NAME || "sks_session";
const MAX_AGE_DAYS = Number(process.env.SESSION_MAX_AGE_DAYS || 7);

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

function hashSessionToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export async function createSession(
  userId: number,
  meta?: { ip?: string | null; userAgent?: string | null }
): Promise<string> {
  const sb = getSupabaseAdmin();
  const rawToken = crypto.randomBytes(32).toString("base64url");
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(
    Date.now() + MAX_AGE_DAYS * 24 * 60 * 60 * 1000
  ).toISOString();

  await sb.from("sessions").insert({
    user_id: userId,
    token_hash: tokenHash,
    ip_address: meta?.ip ?? null,
    user_agent: meta?.userAgent ?? null,
    expires_at: expiresAt,
  });

  await sb
    .from("users")
    .update({ last_login_at: new Date().toISOString() })
    .eq("id", userId);

  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure:
      process.env.NODE_ENV === "production" ||
      process.env.FORCE_SECURE_COOKIE === "true",
    path: "/",
    maxAge: MAX_AGE_DAYS * 24 * 60 * 60,
  });

  return rawToken;
}

export async function destroySession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (token) {
    const sb = getSupabaseAdmin();
    await sb.from("sessions").delete().eq("token_hash", hashSessionToken(token));
  }
  cookieStore.delete(COOKIE_NAME);
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(COOKIE_NAME)?.value;
    if (!token) return null;

    const sb = getSupabaseAdmin();
    const tokenHash = hashSessionToken(token);

    const { data: sessionRow } = await sb
      .from("sessions")
      .select("user_id, expires_at")
      .eq("token_hash", tokenHash)
      .maybeSingle();

    if (!sessionRow) return null;
    if (new Date(sessionRow.expires_at).getTime() < Date.now()) {
      await sb.from("sessions").delete().eq("token_hash", tokenHash);
      return null;
    }

    const { data: userRow } = await sb
      .from("users")
      .select("id, phone, full_name_bn, full_name_en, status, language, organization_id")
      .eq("id", sessionRow.user_id)
      .maybeSingle();

    if (!userRow || userRow.status !== "active") return null;

    const orgId = Number(userRow.organization_id || 1);

    const [{ data: roleRows }, { data: memberRow }, { data: orgRow }] = await Promise.all([
      sb
        .from("user_roles")
        .select("roles(name)")
        .eq("user_id", userRow.id),
      sb
        .from("members")
        .select("id, membership_id")
        .eq("user_id", userRow.id)
        .is("deleted_at", null)
        .maybeSingle(),
      sb
        .from("organizations")
        .select("id, name_bn, name_en, join_code, plan")
        .eq("id", orgId)
        .maybeSingle(),
    ]);

    const roles: RoleName[] = (roleRows || [])
      .map((r: { roles: { name: string } | { name: string }[] | null }) => {
        if (!r.roles) return null;
        return Array.isArray(r.roles) ? r.roles[0]?.name : r.roles.name;
      })
      .filter(Boolean) as RoleName[];

    return {
      id: Number(userRow.id),
      email: userRow.phone || "",
      phone: userRow.phone,
      fullNameBn: userRow.full_name_bn,
      fullNameEn: userRow.full_name_en,
      status: userRow.status,
      language: userRow.language === "en" ? "en" : "bn",
      roles,
      memberId: memberRow?.id ? Number(memberRow.id) : null,
      membershipId: memberRow?.membership_id ?? null,
      organizationId: orgId,
      organizationNameBn: orgRow?.name_bn || "স্টাফ কল্যাণ সমিতি",
      organizationNameEn: orgRow?.name_en || "Staff Kollan Shomiti",
      organizationJoinCode: orgRow?.join_code || "SKS001",
      organizationPlan: orgRow?.plan || "free",
    };
  } catch {
    return null;
  }
}

export function hasRole(user: AuthUser | null, allowed: RoleName[]): boolean {
  if (!user) return false;
  if (user.roles.includes("super_admin")) return true;
  return user.roles.some((r) => allowed.includes(r));
}

export function isStaff(user: AuthUser | null): boolean {
  return hasRole(user, ADMIN_ROLES);
}

export async function requirePageAuth(): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function requirePageRole(allowed: RoleName[]): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!hasRole(user, allowed)) redirect("/member");
  return user;
}

export async function requireApiAuth(): Promise<
  { user: AuthUser; error: null } | { user: null; error: Response }
> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      user: null,
      error: Response.json({ error: "Authentication required" }, { status: 401 }),
    };
  }
  return { user, error: null };
}

export async function requireApiRole(
  allowed: RoleName[]
): Promise<{ user: AuthUser; error: null } | { user: null; error: Response }> {
  const res = await requireApiAuth();
  if (res.error) return res;
  if (!hasRole(res.user, allowed)) {
    return {
      user: null,
      error: Response.json({ error: "Insufficient permissions" }, { status: 403 }),
    };
  }
  return res;
}

export async function logAudit(params: {
  actor?: AuthUser | null;
  action: string;
  entityType: string;
  entityId?: string | number | null;
  details?: Record<string, unknown>;
  ip?: string | null;
}): Promise<void> {
  try {
    const sb = getSupabaseAdmin();
    await sb.from("audit_logs").insert({
      actor_user_id: params.actor?.id ?? null,
      actor_phone: params.actor?.phone ?? null,
      action: params.action,
      entity_type: params.entityType,
      entity_id: params.entityId != null ? String(params.entityId) : null,
      details_json: params.details ?? null,
      ip_address: params.ip ?? null,
    });
  } catch (err) {
    console.error("Failed to write audit log:", err);
  }
}

export async function createNotification(params: {
  type:
    | "announcement"
    | "notice"
    | "meeting"
    | "event"
    | "emergency"
    | "welfare"
    | "finance"
    | "system";
  titleBn: string;
  titleEn: string;
  messageBn: string;
  messageEn: string;
  linkUrl?: string | null;
  isBroadcast?: boolean;
  recipientUserIds?: number[];
  createdBy?: number | null;
}): Promise<number | null> {
  try {
    const sb = getSupabaseAdmin();
    const { data: notif, error } = await sb
      .from("notifications")
      .insert({
        type: params.type,
        title_bn: params.titleBn,
        title_en: params.titleEn,
        message_bn: params.messageBn,
        message_en: params.messageEn,
        link_url: params.linkUrl ?? null,
        is_broadcast: Boolean(params.isBroadcast),
        created_by: params.createdBy ?? null,
      })
      .select("id")
      .single();

    if (error || !notif) return null;

    let recipients: number[] = [];
    if (params.isBroadcast) {
      const { data: users } = await sb
        .from("users")
        .select("id")
        .eq("status", "active");
      recipients = (users || []).map((u) => Number(u.id));
    } else if (params.recipientUserIds?.length) {
      recipients = params.recipientUserIds;
    }

    if (recipients.length > 0) {
      await sb.from("notification_recipients").upsert(
        recipients.map((uid) => ({ notification_id: notif.id, user_id: uid })),
        { onConflict: "notification_id,user_id", ignoreDuplicates: true }
      );
    }

    return Number(notif.id);
  } catch {
    return null;
  }
}

export async function getUnreadNotificationCount(userId: number): Promise<number> {
  try {
    const sb = getSupabaseAdmin();
    const { count } = await sb
      .from("notification_recipients")
      .select("*", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("is_read", false);
    return count ?? 0;
  } catch {
    return 0;
  }
}

export async function getLangFromCookie(): Promise<Lang> {
  try {
    const cookieStore = await cookies();
    const val = cookieStore.get("sks_lang")?.value;
    if (val === "en") return "en";
    return "bn";
  } catch {
    return "bn";
  }
}

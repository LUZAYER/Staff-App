import crypto from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "./db";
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
  const db = getDb();
  const rawToken = crypto.randomBytes(32).toString("base64url");
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(
    Date.now() + MAX_AGE_DAYS * 24 * 60 * 60 * 1000
  ).toISOString();

  db.prepare(
    `INSERT INTO sessions (user_id, token_hash, ip_address, user_agent, expires_at)
     VALUES (?, ?, ?, ?, ?)`
  ).run(userId, tokenHash, meta?.ip ?? null, meta?.userAgent ?? null, expiresAt);

  db.prepare(`UPDATE users SET last_login_at = datetime('now') WHERE id = ?`).run(
    userId
  );

  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && process.env.FORCE_SECURE_COOKIE === "true",
    path: "/",
    maxAge: MAX_AGE_DAYS * 24 * 60 * 60,
  });

  return rawToken;
}

export async function destroySession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (token) {
    const db = getDb();
    db.prepare(`DELETE FROM sessions WHERE token_hash = ?`).run(
      hashSessionToken(token)
    );
  }
  cookieStore.delete(COOKIE_NAME);
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(COOKIE_NAME)?.value;
    if (!token) return null;

    const db = getDb();
    const tokenHash = hashSessionToken(token);

    const row = db
      .prepare(
        `SELECT u.id, u.email, u.phone, u.full_name_bn, u.full_name_en,
                u.status, u.language, s.expires_at,
                m.id AS member_id, m.membership_id
         FROM sessions s
         INNER JOIN users u ON u.id = s.user_id
         LEFT JOIN members m ON m.user_id = u.id AND m.deleted_at IS NULL
         WHERE s.token_hash = ?`
      )
      .get(tokenHash) as
      | {
          id: number;
          email: string;
          phone: string | null;
          full_name_bn: string;
          full_name_en: string;
          status: string;
          language: Lang;
          expires_at: string;
          member_id: number | null;
          membership_id: string | null;
        }
      | undefined;

    if (!row) return null;
    if (new Date(row.expires_at).getTime() < Date.now()) {
      db.prepare(`DELETE FROM sessions WHERE token_hash = ?`).run(tokenHash);
      return null;
    }
    if (row.status !== "active") return null;

    const roleRows = db
      .prepare(
        `SELECT r.name
         FROM user_roles ur
         INNER JOIN roles r ON r.id = ur.role_id
         WHERE ur.user_id = ?`
      )
      .all(row.id) as Array<{ name: RoleName }>;

    return {
      id: row.id,
      email: row.email,
      phone: row.phone,
      fullNameBn: row.full_name_bn,
      fullNameEn: row.full_name_en,
      status: row.status,
      language: row.language === "en" ? "en" : "bn",
      roles: roleRows.map((r) => r.name),
      memberId: row.member_id ?? null,
      membershipId: row.membership_id ?? null,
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

export function logAudit(params: {
  actor?: AuthUser | null;
  action: string;
  entityType: string;
  entityId?: string | number | null;
  details?: Record<string, unknown>;
  ip?: string | null;
}): void {
  try {
    const db = getDb();
    db.prepare(
      `INSERT INTO audit_logs (actor_user_id, actor_email, action, entity_type, entity_id, details_json, ip_address)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(
      params.actor?.id ?? null,
      params.actor?.email ?? null,
      params.action,
      params.entityType,
      params.entityId != null ? String(params.entityId) : null,
      params.details ? JSON.stringify(params.details) : null,
      params.ip ?? null
    );
  } catch (err) {
    console.error("Failed to write audit log:", err);
  }
}

export function createNotification(params: {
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
}): number {
  const db = getDb();
  const res = db
    .prepare(
      `INSERT INTO notifications (type, title_bn, title_en, message_bn, message_en, link_url, is_broadcast, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      params.type,
      params.titleBn,
      params.titleEn,
      params.messageBn,
      params.messageEn,
      params.linkUrl ?? null,
      params.isBroadcast ? 1 : 0,
      params.createdBy ?? null
    );
  const notificationId = Number(res.lastInsertRowid);

  if (params.isBroadcast) {
    const users = db
      .prepare(`SELECT id FROM users WHERE status = 'active'`)
      .all() as Array<{ id: number }>;
    const insertRecip = db.prepare(
      `INSERT OR IGNORE INTO notification_recipients (notification_id, user_id) VALUES (?, ?)`
    );
    for (const u of users) {
      insertRecip.run(notificationId, u.id);
    }
  } else if (params.recipientUserIds && params.recipientUserIds.length > 0) {
    const insertRecip = db.prepare(
      `INSERT OR IGNORE INTO notification_recipients (notification_id, user_id) VALUES (?, ?)`
    );
    for (const uid of params.recipientUserIds) {
      insertRecip.run(notificationId, uid);
    }
  }

  return notificationId;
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

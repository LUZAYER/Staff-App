import { NextRequest, NextResponse } from "next/server";
import { getDb, withTransaction } from "@/lib/db";
import { hashPassword, logAudit, requireApiRole } from "@/lib/auth";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiRole(["super_admin", "admin"]);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const appId = Number(id);
  const body = await req.json();
  const status = body?.status as "approved" | "rejected" | "under_review";
  const reviewNotes = String(body?.reviewNotes || "").trim();

  if (!["approved", "rejected", "under_review"].includes(status)) {
    return NextResponse.json({ error: "Invalid status" }, { status: 400 });
  }

  try {
    const result = withTransaction((db) => {
      const app = db
        .prepare(`SELECT * FROM membership_applications WHERE id = ?`)
        .get(appId) as Record<string, string | number | null> | undefined;

      if (!app) throw new Error("Application not found");
      if (app.status === "approved") throw new Error("Already approved");

      db.prepare(
        `UPDATE membership_applications
         SET status = ?, review_notes = ?, reviewed_by = ?, reviewed_at = datetime('now')
         WHERE id = ?`
      ).run(status, reviewNotes || null, auth.user.id, appId);

      if (status === "approved") {
        const countRow = db.prepare(`SELECT COUNT(*) AS cnt FROM members`).get() as { cnt: number };
        const membershipId = `SKS-${new Date().getFullYear()}-${String(countRow.cnt + 1).padStart(3, "0")}`;

        let userId: number | null = null;
        const email = String(app.email).toLowerCase();
        const existingUser = db.prepare(`SELECT id FROM users WHERE LOWER(email) = ?`).get(email) as { id: number } | undefined;
        if (existingUser) {
          userId = existingUser.id;
        } else {
          const uRes = db
            .prepare(
              `INSERT INTO users (email, phone, full_name_bn, full_name_en, password_hash, status)
               VALUES (?, ?, ?, ?, ?, 'active')`
            )
            .run(email, app.phone, app.full_name_bn, app.full_name_en, hashPassword("Shomiti@2026"));
          userId = Number(uRes.lastInsertRowid);
          const role = db.prepare(`SELECT id FROM roles WHERE name = 'member'`).get() as { id: number };
          db.prepare(`INSERT OR IGNORE INTO user_roles (user_id, role_id) VALUES (?, ?)`).run(userId, role.id);
        }

        const mRes = db
          .prepare(
            `INSERT INTO members
             (user_id, membership_id, employee_id, full_name_bn, full_name_en, guardian_name,
              designation_bn, designation_en, department_id, workplace, phone, email,
              present_address, permanent_address, joining_date, membership_category, status,
              emergency_contact_phone, nominee_name, nominee_relation)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'regular', 'active', ?, ?, ?)`
          )
          .run(
            userId,
            membershipId,
            app.employee_id,
            app.full_name_bn,
            app.full_name_en,
            app.guardian_name,
            app.designation,
            app.designation,
            app.department_id,
            app.workplace,
            app.phone,
            email,
            app.present_address,
            app.permanent_address,
            new Date().toISOString().slice(0, 10),
            app.emergency_contact,
            app.nominee_name,
            app.nominee_relation
          );

        return { membershipId, memberId: Number(mRes.lastInsertRowid) };
      }

      return null;
    });

    logAudit({
      actor: auth.user,
      action: `MEMBERSHIP_APP_${status.toUpperCase()}`,
      entityType: "membership_application",
      entityId: appId,
      details: result ?? { reviewNotes },
    });

    return NextResponse.json({ ok: true, createdMember: result });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update application" },
      { status: 400 }
    );
  }
}

import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { hasRole, logAudit, requireApiAuth, requireApiRole } from "@/lib/auth";
import { saveUploadedFile } from "@/lib/upload";

export async function GET() {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;

  const db = getDb();
  const isAdmin = hasRole(auth.user, ["super_admin", "admin", "accountant"]);
  const isCommittee = hasRole(auth.user, ["committee_member"]);

  let items;
  if (isAdmin) {
    items = db.prepare(`SELECT * FROM documents ORDER BY created_at DESC`).all();
  } else if (isCommittee) {
    items = db
      .prepare(`SELECT * FROM documents WHERE visibility IN ('public', 'members', 'committee') ORDER BY created_at DESC`)
      .all();
  } else {
    items = db
      .prepare(
        `SELECT * FROM documents
         WHERE visibility IN ('public', 'members') OR member_id = ?
         ORDER BY created_at DESC`
      )
      .all(auth.user.memberId ?? -1);
  }

  return NextResponse.json({ items });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiRole(["super_admin", "admin", "committee_member", "accountant"]);
  if (auth.error) return auth.error;

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "File is required" }, { status: 400 });
    }

    const titleBn = String(formData.get("titleBn") || file.name).trim();
    const titleEn = String(formData.get("titleEn") || file.name).trim();
    const category = String(formData.get("category") || "other");
    const visibility = String(formData.get("visibility") || "members");
    const description = String(formData.get("description") || "").trim() || null;

    const saved = await saveUploadedFile(file);
    const res = getDb()
      .prepare(
        `INSERT INTO documents
         (title_bn, title_en, category, visibility, original_name, stored_name, mime_type, file_size, description, uploaded_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        titleBn,
        titleEn,
        category,
        visibility,
        saved.originalName,
        saved.storedName,
        saved.mimeType,
        saved.fileSize,
        description,
        auth.user.id
      );

    const docId = Number(res.lastInsertRowid);
    logAudit({
      actor: auth.user,
      action: "DOCUMENT_UPLOADED",
      entityType: "document",
      entityId: docId,
      details: { titleEn, category, visibility },
    });

    return NextResponse.json({ id: docId, originalName: saved.originalName }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Upload failed" },
      { status: 400 }
    );
  }
}

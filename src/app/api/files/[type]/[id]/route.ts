import fs from "node:fs";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getCurrentUser, hasRole } from "@/lib/auth";
import { resolveStoredFilePath } from "@/lib/upload";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ type: string; id: string }> }
) {
  const { type, id } = await context.params;
  const numericId = Number(id);
  const db = getDb();

  if (type === "attachment") {
    const row = db
      .prepare(
        `SELECT a.*, p.status AS post_status
         FROM post_attachments a
         INNER JOIN news_posts p ON p.id = a.post_id
         WHERE a.id = ?`
      )
      .get(numericId) as
      | { stored_name: string; original_name: string; mime_type: string; post_status: string }
      | undefined;

    if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });

    if (row.post_status !== "published") {
      const user = await getCurrentUser();
      if (!hasRole(user, ["super_admin", "admin", "committee_member"])) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
    }

    const filePath = resolveStoredFilePath(row.stored_name);
    if (!filePath) return NextResponse.json({ error: "File missing" }, { status: 404 });
    const data = fs.readFileSync(filePath);
    return new NextResponse(data, {
      headers: {
        "Content-Type": row.mime_type,
        "Content-Disposition": `inline; filename="${encodeURIComponent(row.original_name)}"`,
      },
    });
  }

  if (type === "document") {
    const doc = db
      .prepare(`SELECT * FROM documents WHERE id = ?`)
      .get(numericId) as
      | {
          stored_name: string;
          original_name: string;
          mime_type: string;
          visibility: string;
          member_id: number | null;
        }
      | undefined;

    if (!doc) return NextResponse.json({ error: "Not found" }, { status: 404 });

    if (doc.visibility !== "public") {
      const user = await getCurrentUser();
      if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

      const isAdmin = hasRole(user, ["super_admin", "admin", "accountant"]);
      const isCommittee = hasRole(user, ["committee_member"]);
      const isOwner = doc.member_id !== null && doc.member_id === user.memberId;

      if (doc.visibility === "admin" && !isAdmin) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      if (doc.visibility === "committee" && !isAdmin && !isCommittee) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      if (doc.visibility === "members" && !isAdmin && !isCommittee && !isOwner && doc.member_id !== null) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
    }

    const filePath = resolveStoredFilePath(doc.stored_name);
    if (!filePath) return NextResponse.json({ error: "File missing" }, { status: 404 });
    const data = fs.readFileSync(filePath);
    return new NextResponse(data, {
      headers: {
        "Content-Type": doc.mime_type,
        "Content-Disposition": `attachment; filename="${encodeURIComponent(doc.original_name)}"`,
      },
    });
  }

  return NextResponse.json({ error: "Invalid file type" }, { status: 400 });
}

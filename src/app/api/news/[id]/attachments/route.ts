import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { logAudit, requireApiRole } from "@/lib/auth";
import { saveUploadedFile } from "@/lib/upload";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiRole(["super_admin", "admin"]);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const postId = Number(id);
  const db = getDb();

  const post = db.prepare(`SELECT id FROM news_posts WHERE id = ?`).get(postId);
  if (!post) {
    return NextResponse.json({ error: "Post not found" }, { status: 404 });
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
    }

    const saved = await saveUploadedFile(file);
    const res = db
      .prepare(
        `INSERT INTO post_attachments (post_id, original_name, stored_name, mime_type, file_size, attachment_type, uploaded_by)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        postId,
        saved.originalName,
        saved.storedName,
        saved.mimeType,
        saved.fileSize,
        saved.attachmentType,
        auth.user.id
      );

    logAudit({
      actor: auth.user,
      action: "NEWS_ATTACHMENT_ADDED",
      entityType: "news_post",
      entityId: postId,
      details: { fileName: saved.originalName, type: saved.attachmentType },
    });

    return NextResponse.json(
      {
        id: Number(res.lastInsertRowid),
        url: `/api/files/attachment/${res.lastInsertRowid}`,
        ...saved,
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Upload failed" },
      { status: 400 }
    );
  }
}

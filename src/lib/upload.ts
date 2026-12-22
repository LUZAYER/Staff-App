import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { getStoragePath } from "./db";

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "text/plain",
]);

const EXT_MAP: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "application/pdf": ".pdf",
  "application/msword": ".doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx",
  "application/vnd.ms-excel": ".xls",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": ".xlsx",
  "text/plain": ".txt",
};

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export interface SavedFileResult {
  originalName: string;
  storedName: string;
  mimeType: string;
  fileSize: number;
  attachmentType: "image" | "pdf" | "document";
}

export async function saveUploadedFile(file: File): Promise<SavedFileResult> {
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    throw new Error(
      "Unsupported file type. Allowed: JPG, PNG, WEBP, GIF, PDF, DOC, DOCX, XLS, XLSX, TXT."
    );
  }
  if (file.size <= 0 || file.size > MAX_FILE_SIZE_BYTES) {
    throw new Error("File size must be between 1 byte and 10 MB.");
  }

  const ext = EXT_MAP[file.type] || ".bin";
  const storedName = `${Date.now()}-${crypto.randomBytes(12).toString("hex")}${ext}`;
  const storageDir = getStoragePath();
  const targetPath = path.join(storageDir, storedName);

  const bytes = Buffer.from(await file.arrayBuffer());
  fs.writeFileSync(targetPath, bytes);

  const attachmentType: "image" | "pdf" | "document" = file.type.startsWith("image/")
    ? "image"
    : file.type === "application/pdf"
    ? "pdf"
    : "document";

  const sanitizedOriginal = path
    .basename(file.name)
    .replace(/[^a-zA-Z0-9._\-\u0980-\u09FF\s]/g, "_")
    .slice(0, 160);

  return {
    originalName: sanitizedOriginal || `file${ext}`,
    storedName,
    mimeType: file.type,
    fileSize: file.size,
    attachmentType,
  };
}

export function resolveStoredFilePath(storedName: string): string | null {
  const safeBase = path.basename(storedName);
  const storageDir = getStoragePath();
  const fullPath = path.join(storageDir, safeBase);
  if (!fullPath.startsWith(storageDir)) return null;
  if (!fs.existsSync(fullPath)) return null;
  return fullPath;
}

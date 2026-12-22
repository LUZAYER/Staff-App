"use client";

import { useState, useRef } from "react";
import { Printer, ShieldCheck, KeyRound, CheckCircle2, Camera, UserCircle } from "lucide-react";
import { useLanguage } from "./LanguageProvider";
import { Spinner } from "./Spinner";
import type { AuthUser } from "@/lib/auth";
import { formatDate, pickText } from "@/lib/utils";

function compressImageToDataUrl(file: File, maxSize = 256): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image file."));
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const scale = Math.min(maxSize / img.width, maxSize / img.height, 1);
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("Canvas not supported."));
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function ProfileClient({
  user,
  member,
}: {
  user: AuthUser;
  member: Record<string, string | null> | null;
}) {
  const { lang, dict } = useLanguage();
  const [photoUrl, setPhotoUrl] = useState<string | null>(member?.photo_url ?? null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoMsg, setPhotoMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    setPhotoMsg(null);
    try {
      const dataUrl = await compressImageToDataUrl(file, 256);
      const res = await fetch("/api/member/photo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ photoUrl: dataUrl }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || dict.common.error);
      setPhotoUrl(dataUrl);
      setPhotoMsg({
        type: "ok",
        text: lang === "bn" ? "ছবি সফলভাবে আপলোড হয়েছে!" : "Profile photo updated!",
      });
    } catch (err) {
      setPhotoMsg({
        type: "err",
        text: err instanceof Error ? err.message : dict.common.error,
      });
    } finally {
      setUploadingPhoto(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const handlePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch("/api/auth/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || dict.common.error);
      setMsg({ type: "ok", text: dict.common.success });
      setCurrentPassword("");
      setNewPassword("");
    } catch (err) {
      setMsg({
        type: "err",
        text: err instanceof Error ? err.message : dict.common.error,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Printable Digital Membership Card with Profile Photo Upload */}
      <div className="card-surface overflow-hidden max-w-lg">
        <div className="bg-[#14452f] px-5 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-6 w-6" />
            <div>
              <div className="text-sm font-bold">{dict.brandName}</div>
              <div className="text-[11px] text-[#c7ddd0]">{dict.member.idCard}</div>
            </div>
          </div>
          <span className="rounded bg-white/15 px-2 py-0.5 text-[11px] font-mono">
            {member?.membership_id || "STAFF"}
          </span>
        </div>

        <div className="p-5">
          <div className="flex items-center gap-4">
            <div className="relative shrink-0">
              {photoUrl ? (
                <img
                  src={photoUrl}
                  alt={pickText(lang, user.fullNameBn, user.fullNameEn)}
                  className="h-20 w-20 rounded-full border-2 border-[#14452f]/20 object-cover"
                />
              ) : (
                <div className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-dashed border-[#c7d4cb] bg-[#f7f8f6] text-[#78837c]">
                  <UserCircle className="h-10 w-10" />
                </div>
              )}
              {member && (
                <>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={handlePhotoChange}
                  />
                  <button
                    type="button"
                    disabled={uploadingPhoto}
                    onClick={() => fileRef.current?.click()}
                    title={lang === "bn" ? "ছবি পরিবর্তন করুন" : "Upload Photo"}
                    className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full bg-[#14452f] text-white shadow hover:bg-[#0e3322] disabled:opacity-60 cursor-pointer no-print"
                  >
                    {uploadingPhoto ? (
                      <Spinner className="h-3.5 w-3.5" />
                    ) : (
                      <Camera className="h-3.5 w-3.5" />
                    )}
                  </button>
                </>
              )}
            </div>

            <div className="min-w-0">
              <div className="text-lg font-bold text-[#14271e] truncate">
                {pickText(lang, user.fullNameBn, user.fullNameEn)}
              </div>
              <div className="text-xs text-[#5b665f]">{user.phone}</div>
              {member && (
                <button
                  type="button"
                  disabled={uploadingPhoto}
                  onClick={() => fileRef.current?.click()}
                  className="mt-1.5 text-xs font-semibold text-[#14452f] hover:underline disabled:opacity-50 cursor-pointer no-print"
                >
                  {uploadingPhoto
                    ? dict.common.loading
                    : photoUrl
                    ? lang === "bn"
                      ? "ছবি পরিবর্তন করুন"
                      : "Change Photo"
                    : lang === "bn"
                    ? "ছবি আপলোড করুন"
                    : "Upload Photo"}
                </button>
              )}
            </div>
          </div>

          {photoMsg && (
            <div
              className={`mt-3 rounded-md border px-3 py-2 text-xs no-print ${
                photoMsg.type === "ok"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-red-200 bg-red-50 text-red-800"
              }`}
            >
              {photoMsg.text}
            </div>
          )}

          {member && (
            <div className="grid grid-cols-2 gap-3 pt-4 mt-4 border-t border-[#eef1ed] text-xs text-[#4e5a53]">
              <div>
                <div className="text-[#78837c]">{dict.member.designation}</div>
                <div className="font-semibold text-[#1b241f]">
                  {pickText(lang, member.designation_bn, member.designation_en, "—")}
                </div>
              </div>
              <div>
                <div className="text-[#78837c]">{dict.member.department}</div>
                <div className="font-semibold text-[#1b241f]">
                  {pickText(lang, member.department_name_bn, member.department_name_en, "—")}
                </div>
              </div>
              <div>
                <div className="text-[#78837c]">{dict.common.phone}</div>
                <div className="font-semibold text-[#1b241f]">{member.phone}</div>
              </div>
              <div>
                <div className="text-[#78837c]">{dict.member.joiningDate}</div>
                <div className="font-semibold text-[#1b241f]">
                  {formatDate(member.joining_date, lang)}
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="border-t border-[#eef1ed] bg-[#f7f8f6] px-5 py-3 flex justify-end no-print">
          <button
            type="button"
            onClick={() => window.print()}
            className="btn-outline inline-flex items-center gap-1.5 px-3 py-1.5 text-xs cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" />
            {dict.member.printIdCard}
          </button>
        </div>
      </div>

      {/* Password Change Form */}
      <div className="card-surface p-6 max-w-lg no-print">
        <div className="flex items-center gap-2 text-sm font-bold text-[#14271e] mb-4">
          <KeyRound className="h-4 w-4 text-[#14452f]" />
          {dict.member.changePassword}
        </div>
        {msg && (
          <div
            className={`mb-4 flex items-center gap-2 rounded-md border px-3 py-2 text-xs ${
              msg.type === "ok"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-red-200 bg-red-50 text-red-800"
            }`}
          >
            {msg.type === "ok" && <CheckCircle2 className="h-3.5 w-3.5" />}
            {msg.text}
          </div>
        )}
        <form onSubmit={handlePassword} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-[#37423c] mb-1">
              {lang === "bn" ? "বর্তমান পাসওয়ার্ড" : "Current Password"}
            </label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full rounded-md border border-[#dfe4de] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#37423c] mb-1">
              {lang === "bn" ? "নতুন পাসওয়ার্ড (কমপক্ষে ৮ অক্ষর)" : "New Password (min 8 chars)"}
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-md border border-[#dfe4de] px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="btn-primary inline-flex items-center justify-center gap-2 px-4 py-2 text-xs disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
          >
            {saving && <Spinner className="h-3.5 w-3.5" />}
            {saving ? dict.common.loading : dict.common.save}
          </button>
        </form>
      </div>
    </div>
  );
}

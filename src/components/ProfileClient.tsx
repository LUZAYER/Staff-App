"use client";

import { useState } from "react";
import { Printer, ShieldCheck, KeyRound, CheckCircle2 } from "lucide-react";
import { useLanguage } from "./LanguageProvider";
import { Spinner } from "./Spinner";
import type { AuthUser } from "@/lib/auth";
import { formatDate, pickText } from "@/lib/utils";

export function ProfileClient({
  user,
  member,
}: {
  user: AuthUser;
  member: Record<string, string | null> | null;
}) {
  const { lang, dict } = useLanguage();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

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
      {/* Printable Digital Membership Card */}
      <div className="card-surface overflow-hidden max-w-lg">
        <div className="bg-[#14452f] px-5 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-6 w-6" />
            <div>
              <div className="text-sm font-bold">{dict.brandName}</div>
              <div className="text-[11px] text-[#c7ddd0]">
                {dict.member.idCard}
              </div>
            </div>
          </div>
          <span className="rounded bg-white/15 px-2 py-0.5 text-[11px] font-mono">
            {member?.membership_id || "STAFF"}
          </span>
        </div>

        <div className="p-5 space-y-2 text-sm">
          <div className="text-lg font-bold text-[#14271e]">
            {pickText(lang, user.fullNameBn, user.fullNameEn)}
          </div>
          {member && (
            <div className="grid grid-cols-2 gap-3 pt-2 text-xs text-[#4e5a53]">
              <div>
                <div className="text-[#78837c]">{dict.member.designation}</div>
                <div className="font-semibold text-[#1b241f]">
                  {pickText(lang, member.designation_bn, member.designation_en)}
                </div>
              </div>
              <div>
                <div className="text-[#78837c]">{dict.member.department}</div>
                <div className="font-semibold text-[#1b241f]">
                  {pickText(lang, member.department_name_bn, member.department_name_en)}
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

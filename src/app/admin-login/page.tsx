"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock, Phone, ShieldAlert } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { Spinner } from "@/components/Spinner";
import { markSessionAlive } from "@/components/SessionGuard";

const STORAGE_KEY = "sks_last_phone_admin";
const STAFF_ROLES = ["super_admin", "admin", "committee_member", "accountant"];

export default function AdminLoginPage() {
  const { lang, dict } = useLanguage();
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) setPhone(saved);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Invalid phone number or password.");

      const roles = (data.user?.roles || []) as string[];
      if (!roles.some((r) => STAFF_ROLES.includes(r))) {
        await fetch("/api/auth/logout", { method: "POST" });
        throw new Error(
          lang === "bn"
            ? "এই অ্যাকাউন্টটি অ্যাডমিন বা কমিটি সদস্য নয়। অনুগ্রহ করে সদস্য লগইন ব্যবহার করুন।"
            : "This account does not have Admin/Committee access. Please use Member Login."
        );
      }

      localStorage.setItem(STORAGE_KEY, phone.trim());
      markSessionAlive();
      router.push("/admin");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f7f8f6] px-4 py-8">
      <div className="card-surface w-full max-w-md p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#1b365d] text-white shadow">
            <ShieldAlert className="h-9 w-9" />
          </div>
          <h1 className="mt-4 text-2xl font-bold text-[#14271e]">
            {lang === "bn" ? "অ্যাডমিন / কমিটি লগইন" : "Admin / Committee Login"}
          </h1>
          <p className="mt-1 text-sm text-[#5b665f]">
            {lang === "bn"
              ? "শুধুমাত্র অনুমোদিত কর্মকর্তা ও কমিটির জন্য"
              : "Authorized administrators and committee members only"}
          </p>
        </div>

        {/* Toggle Switch: Member vs Admin/Committee */}
        <div className="mt-6 grid grid-cols-2 gap-1.5 rounded-xl bg-[#f1f4f0] p-1">
          <Link
            href="/login"
            className="rounded-lg py-2.5 text-center text-sm font-semibold text-[#37423c] hover:bg-white/60"
          >
            {lang === "bn" ? "সদস্য" : "Member"}
          </Link>
          <div className="rounded-lg bg-[#1b365d] py-2.5 text-center text-sm font-bold text-white">
            {lang === "bn" ? "অ্যাডমিন / কমিটি" : "Admin / Committee"}
          </div>
        </div>

        {error && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <div>
            <label className="block text-sm font-bold text-[#37423c] mb-1.5">
              {lang === "bn" ? "মোবাইল নম্বর" : "Phone Number"}
            </label>
            <div className="relative">
              <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#6b766f]" />
              <input
                type="tel"
                required
                autoComplete="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="01XXXXXXXXX"
                className="w-full min-h-[50px] rounded-xl border border-[#dfe4de] py-3 pl-11 pr-4 text-base outline-none focus:border-[#1b365d]"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-bold text-[#37423c] mb-1.5">
              {dict.common.password}
            </label>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={dict.auth.passwordPlaceholder}
              className="w-full min-h-[50px] rounded-xl border border-[#dfe4de] px-4 py-3 text-base outline-none focus:border-[#1b365d]"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[52px] inline-flex items-center justify-center gap-2.5 rounded-xl bg-[#1b365d] py-3 text-base font-bold text-white hover:bg-[#142947] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
          >
            {loading ? <Spinner className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
            {loading ? dict.common.loading : dict.auth.loginBtn}
          </button>
        </form>
      </div>
    </div>
  );
}

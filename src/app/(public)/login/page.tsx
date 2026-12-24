"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock, Phone, ShieldCheck, UserCheck } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { Spinner } from "@/components/Spinner";
import { markSessionAlive } from "@/components/SessionGuard";

const STORAGE_KEY = "sks_last_phone_member";

export default function MemberLoginPage() {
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
      localStorage.setItem(STORAGE_KEY, phone.trim());
      markSessionAlive();
      router.push(data.redirectTo || "/member");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : lang === "bn"
          ? "মোবাইল নম্বর অথবা পাসওয়ার্ড সঠিক নয়।"
          : "Invalid phone number or password."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-8 sm:py-14">
      <div className="card-surface p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#14452f] text-white shadow">
            <ShieldCheck className="h-9 w-9" />
          </div>
          <h1 className="mt-4 text-2xl font-bold text-[#14271e]">
            {lang === "bn" ? "সদস্য লগইন" : "Member Login"}
          </h1>
          <p className="mt-1 text-sm text-[#5b665f]">
            {lang === "bn"
              ? "আপনার মোবাইল নম্বর ও পাসওয়ার্ড দিয়ে প্রবেশ করুন"
              : "Sign in with your phone number and password"}
          </p>
        </div>

        {/* Toggle Switch: Member vs Admin/Committee */}
        <div className="mt-6 grid grid-cols-2 gap-1.5 rounded-xl bg-[#f1f4f0] p-1">
          <div className="rounded-lg bg-[#14452f] py-2.5 text-center text-sm font-bold text-white">
            {lang === "bn" ? "সদস্য" : "Member"}
          </div>
          <Link
            href="/admin-login"
            className="rounded-lg py-2.5 text-center text-sm font-semibold text-[#37423c] hover:bg-white/60"
          >
            {lang === "bn" ? "অ্যাডমিন / কমিটি" : "Admin / Committee"}
          </Link>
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
                className="w-full min-h-[50px] rounded-xl border border-[#dfe4de] py-3 pl-11 pr-4 text-base outline-none focus:border-[#14452f]"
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
              className="w-full min-h-[50px] rounded-xl border border-[#dfe4de] px-4 py-3 text-base outline-none focus:border-[#14452f]"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="btn-primary w-full min-h-[52px] inline-flex items-center justify-center gap-2.5 rounded-xl py-3 text-base font-bold disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
          >
            {loading ? <Spinner className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
            {loading ? dict.common.loading : dict.auth.loginBtn}
          </button>
        </form>

        <div className="mt-6 border-t border-[#eef1ed] pt-5 text-center text-sm text-[#5b665f]">
          {dict.auth.noAccount}{" "}
          <Link
            href="/register"
            className="inline-flex items-center gap-1 font-bold text-[#14452f] hover:underline"
          >
            <UserCheck className="h-4 w-4" />
            {lang === "bn" ? "নতুন নিবন্ধন করুন" : "Register Now"}
          </Link>
        </div>
      </div>
    </div>
  );
}

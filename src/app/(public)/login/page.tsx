"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock, Phone, ShieldCheck } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { Spinner } from "@/components/Spinner";

export default function LoginPage() {
  const { lang, dict } = useLanguage();
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
    <div className="mx-auto max-w-md px-4 py-12 sm:py-16">
      <div className="card-surface p-6 sm:p-8">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#14452f] text-white">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-xl font-bold text-[#14271e]">
            {dict.auth.loginTitle}
          </h1>
          <p className="mt-1 text-xs text-[#5b665f]">
            {lang === "bn"
              ? "আপনার মোবাইল নম্বর ও পাসওয়ার্ড দিয়ে প্রবেশ করুন"
              : "Sign in with your mobile phone number and password"}
          </p>
        </div>

        {error && (
          <div className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#37423c] mb-1">
              {lang === "bn" ? "মোবাইল নম্বর" : "Phone Number"}
            </label>
            <div className="relative">
              <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6b766f]" />
              <input
                type="tel"
                required
                autoComplete="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+8801XXXXXXXXX"
                className="w-full rounded-md border border-[#dfe4de] py-2 pl-9 pr-3 text-sm outline-none focus:border-[#14452f]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#37423c] mb-1">
              {dict.common.password}
            </label>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={dict.auth.passwordPlaceholder}
              className="w-full rounded-md border border-[#dfe4de] px-3 py-2 text-sm outline-none focus:border-[#14452f]"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="btn-primary w-full inline-flex items-center justify-center gap-2 py-2.5 text-sm disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
          >
            {loading ? <Spinner /> : <Lock className="h-4 w-4" />}
            {loading ? dict.common.loading : dict.auth.loginBtn}
          </button>
        </form>

        <div className="mt-6 border-t border-[#eef1ed] pt-4 text-center text-xs text-[#5b665f]">
          {dict.auth.noAccount}{" "}
          <Link
            href="/register"
            className="font-semibold text-[#14452f] hover:underline"
          >
            {lang === "bn" ? "নতুন অ্যাকাউন্ট নিবন্ধন করুন" : "Register a new account"}
          </Link>
        </div>
      </div>
    </div>
  );
}

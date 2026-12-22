"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Building2 } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { Spinner } from "@/components/Spinner";

export default function CreateOrganizationPage() {
  const { lang, dict } = useLanguage();
  const router = useRouter();
  const [form, setForm] = useState({
    orgNameBn: "",
    orgNameEn: "",
    adminNameBn: "",
    adminNameEn: "",
    phone: "",
    password: "",
    confirmPassword: "",
    defaultMonthlyFee: "500",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (form.password !== form.confirmPassword) {
      setError(
        lang === "bn"
          ? "পাসওয়ার্ড এবং নিশ্চিত পাসওয়ার্ড মিলছে না।"
          : "Passwords do not match."
      );
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/organizations/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orgNameBn: form.orgNameBn,
          orgNameEn: form.orgNameEn,
          adminNameBn: form.adminNameBn,
          adminNameEn: form.adminNameEn,
          phone: form.phone,
          password: form.password,
          defaultMonthlyFee: Number(form.defaultMonthlyFee || 500),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || dict.common.error);
      router.push(data.redirectTo || "/admin");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : dict.common.error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <div className="card-surface p-6 sm:p-8">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#14452f] text-white">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[#14271e]">
              {lang === "bn"
                ? "আপনার নিজস্ব সংগঠন তৈরি করুন"
                : "Create Your Organization"}
            </h1>
            <p className="text-xs text-[#5b665f]">
              {lang === "bn"
                ? "প্রতিটি কোম্পানি বা সমিতির জন্য আলাদা ও নিরাপদ ডিজিটাল প্ল্যাটফর্ম"
                : "Launch a completely separate, private welfare workspace for your company or association"}
            </p>
          </div>
        </div>

        {error && (
          <div className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#37423c] mb-1">
                {lang === "bn" ? "সংগঠনের নাম (বাংলা) *" : "Organization Name (Bangla) *"}
              </label>
              <input
                required
                value={form.orgNameBn}
                onChange={(e) => setForm({ ...form, orgNameBn: e.target.value })}
                placeholder="যেমন: পদ্মা স্টাফ কল্যাণ সমিতি"
                className="w-full rounded-md border border-[#dfe4de] px-3 py-2 text-sm outline-none focus:border-[#14452f]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#37423c] mb-1">
                {lang === "bn" ? "সংগঠনের নাম (ইংরেজি) *" : "Organization Name (English) *"}
              </label>
              <input
                required
                value={form.orgNameEn}
                onChange={(e) => setForm({ ...form, orgNameEn: e.target.value })}
                placeholder="e.g. Padma Staff Welfare Society"
                className="w-full rounded-md border border-[#dfe4de] px-3 py-2 text-sm outline-none focus:border-[#14452f]"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#37423c] mb-1">
                {lang === "bn" ? "অ্যাডমিনের নাম (বাংলা) *" : "Admin Name (Bangla) *"}
              </label>
              <input
                required
                value={form.adminNameBn}
                onChange={(e) => setForm({ ...form, adminNameBn: e.target.value })}
                className="w-full rounded-md border border-[#dfe4de] px-3 py-2 text-sm outline-none focus:border-[#14452f]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#37423c] mb-1">
                {lang === "bn" ? "অ্যাডমিনের নাম (ইংরেজি) *" : "Admin Name (English) *"}
              </label>
              <input
                required
                value={form.adminNameEn}
                onChange={(e) => setForm({ ...form, adminNameEn: e.target.value })}
                className="w-full rounded-md border border-[#dfe4de] px-3 py-2 text-sm outline-none focus:border-[#14452f]"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#37423c] mb-1">
                {lang === "bn" ? "মোবাইল নম্বর (অ্যাডমিন লগইন) *" : "Admin Phone Number *"}
              </label>
              <input
                type="tel"
                required
                placeholder="01XXXXXXXXX"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full rounded-md border border-[#dfe4de] px-3 py-2 text-sm outline-none focus:border-[#14452f]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#37423c] mb-1">
                {lang === "bn" ? "ডিফল্ট মাসিক চাঁদা (৳)" : "Default Monthly Fee (BDT)"}
              </label>
              <input
                type="number"
                min="0"
                value={form.defaultMonthlyFee}
                onChange={(e) =>
                  setForm({ ...form, defaultMonthlyFee: e.target.value })
                }
                className="w-full rounded-md border border-[#dfe4de] px-3 py-2 text-sm outline-none focus:border-[#14452f]"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#37423c] mb-1">
                {lang === "bn" ? "পাসওয়ার্ড (কমপক্ষে ৮ অক্ষর) *" : "Password (min 8 chars) *"}
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="w-full rounded-md border border-[#dfe4de] px-3 py-2 text-sm outline-none focus:border-[#14452f]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#37423c] mb-1">
                {lang === "bn" ? "পাসওয়ার্ড নিশ্চিত করুন *" : "Confirm Password *"}
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={form.confirmPassword}
                onChange={(e) =>
                  setForm({ ...form, confirmPassword: e.target.value })
                }
                className="w-full rounded-md border border-[#dfe4de] px-3 py-2 text-sm outline-none focus:border-[#14452f]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="btn-primary w-full inline-flex items-center justify-center gap-2 py-2.5 text-sm disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
          >
            {loading && <Spinner />}
            {loading
              ? dict.common.loading
              : lang === "bn"
              ? "সংগঠন তৈরি করে শুরু করুন"
              : "Create Organization & Launch"}
          </button>
        </form>

        <div className="mt-5 text-center text-xs text-[#5b665f]">
          {lang === "bn" ? "ইতিমধ্যে একটি সংগঠনের কোড আছে?" : "Already have an organization join code?"}{" "}
          <Link href="/register" className="font-semibold text-[#14452f] hover:underline">
            {lang === "bn" ? "সদস্য হিসেবে নিবন্ধন করুন" : "Join as a Member"}
          </Link>
        </div>
      </div>
    </div>
  );
}

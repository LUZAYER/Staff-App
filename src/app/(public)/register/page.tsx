"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { UserPlus, CheckCircle2 } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { Spinner } from "@/components/Spinner";

export default function RegisterPage() {
  const { lang, dict } = useLanguage();
  const router = useRouter();
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const [form, setForm] = useState({
    joinCode: "",
    phone: "",
    password: "",
    confirmPassword: "",
    fullNameBn: "",
    fullNameEn: "",
    employeeId: "",
    designation: "",
    workplace: "",
    guardianName: "",
    presentAddress: "",
    nomineeName: "",
    nomineeRelation: "",
    emergencyContact: "",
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
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || dict.common.error);
      if (data.pendingApproval) {
        setSubmittedId(data.membershipId || "PENDING");
        return;
      }
      router.push(data.redirectTo || "/member");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : dict.common.error);
    } finally {
      setLoading(false);
    }
  };

  if (submittedId) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16">
        <div className="card-surface p-8 text-center">
          <CheckCircle2 className="mx-auto h-12 w-12 text-[#14452f]" />
          <h1 className="mt-4 text-xl font-bold text-[#14271e]">
            {lang === "bn"
              ? "নিবন্ধন সফলভাবে জমা হয়েছে!"
              : "Registration Submitted!"}
          </h1>
          <p className="mt-2 text-sm text-[#5b665f]">
            {lang === "bn"
              ? "আপনার অ্যাকাউন্টটি অ্যাডমিন অনুমোদনের জন্য পাঠানো হয়েছে। অ্যাডমিন অনুমোদন করার পর আপনি আপনার মোবাইল নম্বর ও পাসওয়ার্ড দিয়ে লগইন করতে পারবেন।"
              : "Your registration has been sent to the administrator for approval. Once approved, you can sign in with your phone number and password."}
          </p>
          <p className="mt-3 text-xs text-[#5b665f]">
            {lang === "bn" ? "সদস্য আইডি:" : "Membership ID:"}{" "}
            <strong className="text-[#14452f]">{submittedId}</strong>
          </p>
          <Link
            href="/login"
            className="btn-primary mt-6 inline-block px-6 py-2.5 text-sm"
          >
            {dict.nav.login}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <div className="card-surface p-6 sm:p-8">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#14452f] text-white">
            <UserPlus className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[#14271e]">
              {lang === "bn" ? "সদস্য নিবন্ধন" : "Member Registration"}
            </h1>
            <p className="text-xs text-[#5b665f]">
              {lang === "bn"
                ? "আপনার মোবাইল নম্বর ও প্রয়োজনীয় তথ্য দিয়ে অ্যাকাউন্ট তৈরি করুন"
                : "Create your account using your mobile number and member details"}
            </p>
          </div>
        </div>

        {error && (
          <div className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="rounded-lg border border-[#cde0d4] bg-[#eaf2ed]/50 p-3.5">
            <label className="block text-xs font-semibold text-[#14452f] mb-1">
              {lang === "bn" ? "সংগঠন জয়েন কোড *" : "Organization Join Code *"}
            </label>
            <input
              required
              value={form.joinCode}
              onChange={(e) =>
                setForm({ ...form, joinCode: e.target.value.toUpperCase() })
              }
              placeholder="e.g. SKS001"
              className="w-full rounded-md border border-[#dfe4de] bg-white px-3 py-2 text-sm font-mono uppercase outline-none focus:border-[#14452f]"
            />
            <p className="mt-1 text-[11px] text-[#4e5a53]">
              {lang === "bn"
                ? "নতুন সংগঠন খুলতে চান? "
                : "Starting a new organization? "}
              <Link
                href="/create-organization"
                className="font-semibold text-[#14452f] underline"
              >
                {lang === "bn" ? "এখানে ক্লিক করুন" : "Create one here"}
              </Link>
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#37423c] mb-1">
                {lang === "bn" ? "পূর্ণ নাম (বাংলা) *" : "Full Name (Bangla) *"}
              </label>
              <input
                required
                value={form.fullNameBn}
                onChange={(e) => setForm({ ...form, fullNameBn: e.target.value })}
                className="w-full rounded-md border border-[#dfe4de] px-3 py-2 text-sm outline-none focus:border-[#14452f]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#37423c] mb-1">
                {lang === "bn" ? "পূর্ণ নাম (ইংরেজি) *" : "Full Name (English) *"}
              </label>
              <input
                required
                value={form.fullNameEn}
                onChange={(e) => setForm({ ...form, fullNameEn: e.target.value })}
                className="w-full rounded-md border border-[#dfe4de] px-3 py-2 text-sm outline-none focus:border-[#14452f]"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-[#37423c] mb-1">
                {lang === "bn" ? "মোবাইল নম্বর *" : "Phone Number *"}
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

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-[#37423c] mb-1">
                {lang === "bn" ? "পদবি" : "Designation"}
              </label>
              <input
                value={form.designation}
                onChange={(e) => setForm({ ...form, designation: e.target.value })}
                className="w-full rounded-md border border-[#dfe4de] px-3 py-2 text-sm outline-none focus:border-[#14452f]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#37423c] mb-1">
                {lang === "bn" ? "কর্মচারী আইডি" : "Employee ID"}
              </label>
              <input
                value={form.employeeId}
                onChange={(e) => setForm({ ...form, employeeId: e.target.value })}
                className="w-full rounded-md border border-[#dfe4de] px-3 py-2 text-sm outline-none focus:border-[#14452f]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#37423c] mb-1">
                {lang === "bn" ? "কর্মস্থল / শাখা" : "Workplace / Branch"}
              </label>
              <input
                value={form.workplace}
                onChange={(e) => setForm({ ...form, workplace: e.target.value })}
                className="w-full rounded-md border border-[#dfe4de] px-3 py-2 text-sm outline-none focus:border-[#14452f]"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#37423c] mb-1">
                {lang === "bn" ? "পিতা / মাতার নাম" : "Father / Guardian Name"}
              </label>
              <input
                value={form.guardianName}
                onChange={(e) =>
                  setForm({ ...form, guardianName: e.target.value })
                }
                className="w-full rounded-md border border-[#dfe4de] px-3 py-2 text-sm outline-none focus:border-[#14452f]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#37423c] mb-1">
                {lang === "bn" ? "জরুরি যোগাযোগ নম্বর" : "Emergency Contact Phone"}
              </label>
              <input
                type="tel"
                value={form.emergencyContact}
                onChange={(e) =>
                  setForm({ ...form, emergencyContact: e.target.value })
                }
                className="w-full rounded-md border border-[#dfe4de] px-3 py-2 text-sm outline-none focus:border-[#14452f]"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#37423c] mb-1">
                {lang === "bn" ? "নমিনির নাম" : "Nominee Name"}
              </label>
              <input
                value={form.nomineeName}
                onChange={(e) => setForm({ ...form, nomineeName: e.target.value })}
                className="w-full rounded-md border border-[#dfe4de] px-3 py-2 text-sm outline-none focus:border-[#14452f]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#37423c] mb-1">
                {lang === "bn" ? "নমিনির সাথে সম্পর্ক" : "Nominee Relation"}
              </label>
              <input
                value={form.nomineeRelation}
                onChange={(e) =>
                  setForm({ ...form, nomineeRelation: e.target.value })
                }
                className="w-full rounded-md border border-[#dfe4de] px-3 py-2 text-sm outline-none focus:border-[#14452f]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#37423c] mb-1">
              {lang === "bn" ? "বর্তমান ঠিকানা" : "Present Address"}
            </label>
            <textarea
              rows={2}
              value={form.presentAddress}
              onChange={(e) =>
                setForm({ ...form, presentAddress: e.target.value })
              }
              className="w-full rounded-md border border-[#dfe4de] px-3 py-2 text-sm outline-none focus:border-[#14452f]"
            />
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
              ? "নিবন্ধন সম্পন্ন করুন"
              : "Complete Registration"}
          </button>
        </form>

        <div className="mt-5 text-center text-xs text-[#5b665f]">
          {lang === "bn" ? "ইতিমধ্যে অ্যাকাউন্ট আছে?" : "Already have an account?"}{" "}
          <Link href="/login" className="font-semibold text-[#14452f] hover:underline">
            {dict.nav.login}
          </Link>
        </div>
      </div>
    </div>
  );
}

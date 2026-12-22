"use client";

import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { Spinner } from "@/components/Spinner";

export default function JoinPage() {
  const { lang, dict } = useLanguage();
  const [form, setForm] = useState({
    fullNameBn: "",
    fullNameEn: "",
    guardianName: "",
    employeeId: "",
    designation: "",
    workplace: "",
    phone: "",
    presentAddress: "",
    nomineeName: "",
    nomineeRelation: "",
    emergencyContact: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [appCode, setAppCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/membership-applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || dict.common.error);
      setAppCode(data.appCode);
    } catch (err) {
      setError(err instanceof Error ? err.message : dict.common.error);
    } finally {
      setSubmitting(false);
    }
  };

  if (appCode) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <div className="card-surface p-8 text-center">
          <CheckCircle2 className="mx-auto h-12 w-12 text-[#14452f]" />
          <h1 className="mt-4 text-xl font-bold text-[#14271e]">
            {lang === "bn"
              ? "আপনার সদস্যপদ আবেদন সফলভাবে জমা হয়েছে!"
              : "Membership Application Submitted!"}
          </h1>
          <p className="mt-2 text-sm text-[#5b665f]">
            {lang === "bn" ? "আপনার আবেদন নম্বর:" : "Your Application Reference:"}{" "}
            <strong className="text-[#14452f]">{appCode}</strong>
          </p>
          <p className="mt-3 text-xs text-[#5b665f]">
            {lang === "bn"
              ? "কমিটি আপনার আবেদন যাচাই করে অনুমোদনের পর যোগাযোগ করবে।"
              : "The executive committee will review your application and notify you upon approval."}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="card-surface p-6 sm:p-8">
        <h1 className="text-2xl font-bold text-[#14271e]">
          {dict.auth.registerTitle}
        </h1>
        <p className="mt-1 text-sm text-[#5b665f]">{dict.auth.registerSubtitle}</p>

        {error && (
          <div className="mt-4 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#37423c] mb-1">
                {lang === "bn" ? "পূর্ণ নাম (বাংলা)" : "Full Name (Bangla)"} *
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
                {lang === "bn" ? "পূর্ণ নাম (ইংরেজি)" : "Full Name (English)"} *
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
                {dict.common.phone} *
              </label>
              <input
                type="tel"
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="01XXXXXXXXX"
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

          <div>
            <label className="block text-xs font-semibold text-[#37423c] mb-1">
              {lang === "bn" ? "পিতা / মাতার নাম" : "Father / Guardian Name"}
            </label>
            <input
              value={form.guardianName}
              onChange={(e) => setForm({ ...form, guardianName: e.target.value })}
              className="w-full rounded-md border border-[#dfe4de] px-3 py-2 text-sm outline-none focus:border-[#14452f]"
            />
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
                {lang === "bn" ? "নমিনির সাথে সম্পর্ক" : "Relation with Nominee"}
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
            disabled={submitting}
            className="btn-primary inline-flex items-center justify-center gap-2 px-6 py-2.5 text-sm disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
          >
            {submitting && <Spinner />}
            {submitting ? dict.common.loading : dict.common.submit}
          </button>
        </form>
      </div>
    </div>
  );
}

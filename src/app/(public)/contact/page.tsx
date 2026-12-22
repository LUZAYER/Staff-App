"use client";

import { useState } from "react";
import { CheckCircle2, Mail, MapPin, Phone, Clock } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { Spinner } from "@/components/Spinner";

export default function ContactPage() {
  const { lang, dict } = useLanguage();
  const [form, setForm] = useState({
    name: "",
    phone: "",
    subject: "",
    message: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || dict.common.error);
      setDone(true);
      setForm({ name: "", phone: "", subject: "", message: "" });
    } catch (err) {
      setError(err instanceof Error ? err.message : dict.common.error);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="text-2xl font-bold text-[#14271e] sm:text-3xl">
        {dict.contact.title}
      </h1>
      <p className="mt-1.5 text-sm text-[#5b665f]">{dict.contact.subtitle}</p>

      <div className="mt-8 grid gap-6 lg:grid-cols-5">
        <div className="lg:col-span-2 space-y-4">
          <div className="card-surface p-5 space-y-4 text-sm">
            <div className="flex items-start gap-3">
              <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[#14452f]" />
              <div>
                <div className="font-semibold text-[#1b241f]">
                  {dict.contact.officeAddress}
                </div>
                <div className="text-xs text-[#5b665f]">
                  {lang === "bn"
                    ? "কক্ষ ৪০২, ৪র্থ তলা, দিলকুশা বা/এ, মতিঝিল, ঢাকা-১০০০"
                    : "Room 402, 4th Floor, Dilkusha C/A, Motijheel, Dhaka-1000"}
                </div>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Phone className="mt-0.5 h-5 w-5 shrink-0 text-[#14452f]" />
              <div>
                <div className="font-semibold text-[#1b241f]">
                  {dict.contact.phoneLabel}
                </div>
                <div className="text-xs text-[#5b665f]">+880 1711-000111</div>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Mail className="mt-0.5 h-5 w-5 shrink-0 text-[#14452f]" />
              <div>
                <div className="font-semibold text-[#1b241f]">
                  {dict.contact.emailLabel}
                </div>
                <div className="text-xs text-[#5b665f]">
                  info@staffkollanshomiti.org.bd
                </div>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Clock className="mt-0.5 h-5 w-5 shrink-0 text-[#14452f]" />
              <div>
                <div className="font-semibold text-[#1b241f]">
                  {dict.contact.officeHours}
                </div>
                <div className="text-xs text-[#5b665f]">
                  {lang === "bn"
                    ? "রবিবার - বৃহস্পতিবার, সকাল ৯:৩০ - বিকাল ৪:৩০"
                    : "Sunday - Thursday, 9:30 AM - 4:30 PM"}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-3 card-surface p-6">
          <h2 className="text-lg font-bold text-[#14271e]">
            {dict.contact.formTitle}
          </h2>

          {done && (
            <div className="mt-4 flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{dict.contact.sentSuccess}</span>
            </div>
          )}

          {error && (
            <div className="mt-4 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#37423c] mb-1">
                  {dict.contact.nameLabel} *
                </label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full rounded-md border border-[#dfe4de] px-3 py-2 text-sm outline-none focus:border-[#14452f]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#37423c] mb-1">
                  {dict.common.phone} *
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
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#37423c] mb-1">
                {dict.contact.subjectLabel} *
              </label>
              <input
                required
                value={form.subject}
                onChange={(e) => setForm({ ...form, subject: e.target.value })}
                className="w-full rounded-md border border-[#dfe4de] px-3 py-2 text-sm outline-none focus:border-[#14452f]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#37423c] mb-1">
                {dict.contact.messageLabel} *
              </label>
              <textarea
                rows={4}
                required
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
                className="w-full rounded-md border border-[#dfe4de] px-3 py-2 text-sm outline-none focus:border-[#14452f]"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="btn-primary inline-flex items-center justify-center gap-2 px-6 py-2.5 text-sm disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
            >
              {submitting && <Spinner />}
              {submitting ? dict.common.loading : dict.contact.sendBtn}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

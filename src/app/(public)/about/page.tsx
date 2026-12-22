import { CheckCircle2, ShieldCheck } from "lucide-react";
import { ensureBootstrapped } from "@/lib/bootstrap";
import { getSettingsMap } from "@/lib/db";
import { getLangFromCookie } from "@/lib/auth";
import { getDictionary } from "@/lib/i18n";

export default async function AboutPage() {
  ensureBootstrapped();
  const lang = await getLangFromCookie();
  const dict = getDictionary(lang);
  const settings = getSettingsMap();

  const objectives =
    lang === "bn"
      ? [
          "সকল সদস্যের জরুরি চিকিৎসা ও পারিবারিক বিপদে আর্থিক সহায়তা প্রদান।",
          "ডাবল-এন্ট্রি হিসাব ব্যবস্থার মাধ্যমে শতভাগ আর্থিক স্বচ্ছতা নিশ্চিত করা।",
          "সদস্যদের মাসিক চাঁদা, অনুদান ও তহবিলের নিরাপদ ডিজিটাল রেকর্ড সংরক্ষণ।",
          "নিয়মিত সাধারণ সভা, স্বাস্থ্য ক্যাম্প ও সামাজিক কল্যাণমূলক কর্মসূচি আয়োজন।",
          "পাবলিক নিউজ ফিডের মাধ্যমে সকল অফিশিয়াল নোটিশ দ্রুত পৌঁছে দেওয়া।",
        ]
      : [
          "Provide timely financial assistance to members during medical and family emergencies.",
          "Maintain full financial transparency through double-entry cooperative bookkeeping.",
          "Preserve secure digital records of contributions, donations, and welfare disbursements.",
          "Organize regular general meetings, health camps, and staff welfare programs.",
          "Ensure open, accessible communication through the official public news feed.",
        ];

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      <div className="card-surface p-6 sm:p-8">
        <div className="inline-flex items-center gap-2 rounded-full bg-[#eaf2ed] px-3 py-1 text-xs font-semibold text-[#14452f]">
          <ShieldCheck className="h-3.5 w-3.5" />
          {dict.brandName}
        </div>
        <h1 className="mt-4 text-2xl font-bold text-[#14271e] sm:text-3xl">
          {dict.home.aboutTitle}
        </h1>
        <p className="mt-3 text-sm sm:text-base text-[#3e4b43] leading-relaxed">
          {dict.home.aboutText}
        </p>

        <div className="mt-6 grid grid-cols-2 gap-4 rounded-lg border border-[#dfe4de] bg-[#f7f8f6] p-4 sm:grid-cols-3 text-xs">
          <div>
            <div className="text-[#5b665f]">{lang === "bn" ? "প্রতিষ্ঠিত" : "Established"}</div>
            <div className="mt-0.5 text-sm font-bold text-[#14271e]">
              {settings.established_year || "2014"}
            </div>
          </div>
          <div>
            <div className="text-[#5b665f]">{lang === "bn" ? "নিবন্ধন নম্বর" : "Registration No"}</div>
            <div className="mt-0.5 text-sm font-bold text-[#14271e]">
              {settings.org_reg_no || "স-১২৮৪৯/ঢাকা"}
            </div>
          </div>
          <div>
            <div className="text-[#5b665f]">{lang === "bn" ? "চলতি অর্থবছর" : "Fiscal Year"}</div>
            <div className="mt-0.5 text-sm font-bold text-[#14271e]">
              {settings.fiscal_year || "2026-2027"}
            </div>
          </div>
        </div>

        <h2 className="mt-8 text-lg font-bold text-[#14271e]">
          {lang === "bn" ? "মূল উদ্দেশ্যসমূহ" : "Core Objectives"}
        </h2>
        <ul className="mt-3 space-y-2.5 text-sm text-[#3e4b43]">
          {objectives.map((item, idx) => (
            <li key={idx} className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#14452f]" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

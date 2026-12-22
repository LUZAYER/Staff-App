import { Mail, Phone } from "lucide-react";
import { ensureBootstrapped } from "@/lib/bootstrap";
import { getDb } from "@/lib/db";
import { getLangFromCookie } from "@/lib/auth";
import { getDictionary } from "@/lib/i18n";
import { pickText } from "@/lib/utils";

interface CommitteeMember {
  id: number;
  full_name_bn: string;
  full_name_en: string;
  position_bn: string;
  position_en: string;
  department_bn: string | null;
  department_en: string | null;
  phone: string | null;
  email: string | null;
  term_label: string;
}

export default async function CommitteePage() {
  ensureBootstrapped();
  const lang = await getLangFromCookie();
  const dict = getDictionary(lang);
  const members = getDb()
    .prepare(
      `SELECT * FROM committee_members WHERE is_active = 1 ORDER BY display_order ASC, id ASC`
    )
    .all() as unknown as CommitteeMember[];

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="max-w-2xl">
        <h1 className="text-2xl font-bold text-[#14271e] sm:text-3xl">
          {dict.committee.title}
        </h1>
        <p className="mt-1.5 text-sm text-[#5b665f]">{dict.committee.subtitle}</p>
      </div>

      <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {members.map((m) => (
          <div key={m.id} className="card-surface p-6">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#14452f] text-base font-bold text-white">
                {m.full_name_en
                  .split(" ")
                  .slice(0, 2)
                  .map((p) => p[0])
                  .join("")}
              </div>
              <div>
                <h2 className="text-base font-bold text-[#14271e]">
                  {pickText(lang, m.full_name_bn, m.full_name_en)}
                </h2>
                <div className="text-xs font-semibold text-[#14452f]">
                  {pickText(lang, m.position_bn, m.position_en)}
                </div>
                <div className="text-xs text-[#5b665f]">
                  {pickText(lang, m.department_bn, m.department_en)}
                </div>
              </div>
            </div>

            <div className="mt-4 border-t border-[#eef1ed] pt-3 space-y-1.5 text-xs text-[#4e5a53]">
              <div className="text-[#1b365d] font-medium">
                {dict.committee.term}: {m.term_label}
              </div>
              {m.phone && (
                <div className="flex items-center gap-1.5">
                  <Phone className="h-3.5 w-3.5 text-[#14452f]" />
                  <span>{m.phone}</span>
                </div>
              )}
              {m.email && (
                <div className="flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 text-[#14452f]" />
                  <span>{m.email}</span>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

"use client";

import { useState, useEffect, useCallback } from "react";
import { Phone, Search } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { MemberDepositModal } from "@/components/MemberDepositModal";
import { pickText } from "@/lib/utils";

interface DirectoryMember {
  id: number;
  membership_id: string;
  full_name_bn: string;
  full_name_en: string;
  designation_bn: string | null;
  designation_en: string | null;
  department_name_bn: string | null;
  department_name_en: string | null;
  workplace: string | null;
  phone: string;
  joining_date: string;
  photo_url: string | null;
}

export default function MemberDirectoryPage() {
  const { lang, dict } = useLanguage();
  const [members, setMembers] = useState<DirectoryMember[]>([]);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = q ? `?q=${encodeURIComponent(q)}` : "";
      const res = await fetch(`/api/member/directory${qs}`);
      const data = await res.json();
      setMembers(data.items || []);
    } finally {
      setLoading(false);
    }
  }, [q]);

  useEffect(() => {
    const t = setTimeout(load, 180);
    return () => clearTimeout(t);
  }, [load]);

  return (
    <div className="space-y-5">
      {selectedId !== null && (
        <MemberDepositModal
          memberId={selectedId}
          lang={lang}
          onClose={() => setSelectedId(null)}
        />
      )}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-[#14271e]">
            {lang === "bn" ? "সদস্য তালিকা" : "Members"}
          </h2>
          <p className="text-xs text-[#5b665f]">
            {lang === "bn"
              ? "সমিতির সকল সক্রিয় সদস্যের প্রোফাইল দেখুন।"
              : "Browse profiles of active members."}
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6b766f]" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={lang === "bn" ? "নাম, আইডি বা ফোন দিয়ে খুঁজুন..." : "Search name, ID or phone..."}
            className="w-full rounded-md border border-[#dfe4de] bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-[#14452f]"
          />
        </div>
      </div>

      {loading ? (
        <div className="card-surface p-10 text-center text-sm text-[#5b665f]">
          {dict.common.loading}
        </div>
      ) : members.length === 0 ? (
        <div className="card-surface p-10 text-center text-sm text-[#5b665f]">
          {dict.common.noData}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {members.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setSelectedId(m.id)}
              className="card-surface w-full min-w-0 p-4 flex items-center gap-3.5 text-left hover:border-[#14452f] transition-colors cursor-pointer"
            >
              {m.photo_url ? (
                <img
                  src={m.photo_url}
                  alt={pickText(lang, m.full_name_bn, m.full_name_en)}
                  className="h-12 w-12 rounded-full border border-[#dfe4de] object-cover shrink-0"
                />
              ) : (
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#14452f] text-base font-bold text-white">
                  {(m.full_name_en || m.full_name_bn || "S").slice(0, 1).toUpperCase()}
                </div>
              )}

              <div className="min-w-0 flex-1">
                <div className="font-bold text-sm sm:text-base text-[#14271e] truncate">
                  {pickText(lang, m.full_name_bn, m.full_name_en)}
                </div>
                <div className="mt-0.5 flex items-center gap-1.5 text-xs sm:text-sm text-[#5b665f] truncate">
                  <Phone className="h-3.5 w-3.5 shrink-0 text-[#14452f]" />
                  <span className="truncate">{m.phone}</span>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

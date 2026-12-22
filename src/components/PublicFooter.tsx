"use client";

import Link from "next/link";
import { ShieldCheck, Phone, Mail, MapPin } from "lucide-react";
import { useLanguage } from "./LanguageProvider";

export function PublicFooter({
  settings,
}: {
  settings: Record<string, string>;
}) {
  const { lang, dict } = useLanguage();
  const address =
    lang === "bn"
      ? settings.org_address_bn || "দিলকুশা বা/এ, মতিঝিল, ঢাকা-১০০০"
      : settings.org_address_en || "Dilkusha C/A, Motijheel, Dhaka-1000";

  return (
    <footer className="border-t border-[#dfe4de] bg-[#12261d] text-[#d9e4de] no-print">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-3">
          <div>
            <div className="flex items-center gap-2.5 text-white">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <span className="text-lg font-bold">{dict.brandName}</span>
            </div>
            <p className="mt-3 text-sm text-[#b9cabe] leading-relaxed">
              {dict.home.aboutText}
            </p>
            <p className="mt-2 text-xs text-[#91a798]">
              {lang === "bn" ? "নিবন্ধন নং:" : "Reg No:"}{" "}
              {settings.org_reg_no || "স-১২৮৪৯/ঢাকা"}
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider text-white">
              {lang === "bn" ? "গুরুত্বপূর্ণ লিংক" : "Quick Links"}
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-[#c7d6cc]">
              <li><Link href="/news" className="hover:text-white">{dict.nav.news}</Link></li>
              <li><Link href="/notices" className="hover:text-white">{dict.nav.notices}</Link></li>
              <li><Link href="/events" className="hover:text-white">{dict.nav.events}</Link></li>
              <li><Link href="/committee" className="hover:text-white">{dict.nav.committee}</Link></li>
              <li><Link href="/join" className="hover:text-white">{dict.nav.join}</Link></li>
              <li><Link href="/login" className="hover:text-white">{dict.nav.login}</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider text-white">
              {dict.nav.contact}
            </h3>
            <ul className="mt-3 space-y-2.5 text-sm text-[#c7d6cc]">
              <li className="flex items-start gap-2">
                <MapPin className="mt-1 h-4 w-4 shrink-0 text-[#86b99c]" />
                <span>{address}</span>
              </li>
              <li className="flex items-center gap-2">
                <Phone className="h-4 w-4 shrink-0 text-[#86b99c]" />
                <span>{settings.org_phone || "+880 1711-000111"}</span>
              </li>
              <li className="flex items-center gap-2">
                <Mail className="h-4 w-4 shrink-0 text-[#86b99c]" />
                <span>{settings.org_email || "info@staffkollanshomiti.org.bd"}</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 border-t border-white/10 pt-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#91a798]">
          <p>
            © {new Date().getFullYear()} {dict.brandName}.{" "}
            {lang === "bn" ? "সর্বস্বত্ব সংরক্ষিত।" : "All rights reserved."}
          </p>
          <p>{dict.brandTagline}</p>
        </div>
      </div>
    </footer>
  );
}

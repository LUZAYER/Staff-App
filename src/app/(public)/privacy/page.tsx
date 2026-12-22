import { getLangFromCookie } from "@/lib/auth";

export default async function PrivacyPolicyPage() {
  const lang = await getLangFromCookie();

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <div className="card-surface p-6 sm:p-8 space-y-5 text-sm text-[#37423c] leading-relaxed">
        <h1 className="text-2xl font-bold text-[#14271e]">
          {lang === "bn" ? "গোপনীয়তা নীতিমালা (Privacy Policy)" : "Privacy Policy"}
        </h1>
        <p className="text-xs text-[#5b665f]">Last updated: December 22, 2026</p>

        <p>
          Staff Kollan Shomiti (স্টাফ কল্যাণ সমিতি) is a multi-tenant digital
          management platform for staff welfare associations and cooperative societies.
          Each organization operates in an isolated workspace.
        </p>

        <h2 className="text-base font-bold text-[#14271e]">1. Information We Collect</h2>
        <ul className="list-disc pl-5 space-y-1">
          <li>Name (Bangla &amp; English), mobile phone number, and optional profile photo.</li>
          <li>Optional employment details (designation, employee ID, workplace).</li>
          <li>Membership contributions, welfare applications, and official records entered by your organization.</li>
        </ul>

        <h2 className="text-base font-bold text-[#14271e]">2. How We Use Information</h2>
        <p>
          Your data is used strictly to operate your organization&apos;s membership,
          notifications, welfare applications, and accounting records. We never sell or
          share your personal information with third-party advertisers.
        </p>

        <h2 className="text-base font-bold text-[#14271e]">3. Data Security &amp; Isolation</h2>
        <p>
          Passwords are hashed using salted <code>scrypt</code> cryptography. Sessions
          use HTTP-only encrypted cookies over HTTPS. Each organization&apos;s records
          are logically isolated by <code>organization_id</code>.
        </p>

        <h2 className="text-base font-bold text-[#14271e]">4. Account Deletion &amp; Contact</h2>
        <p>
          To request deletion of your account and personal data, contact your
          organization administrator or email{" "}
          <a href="mailto:luzayer.pro@gmail.com" className="font-semibold text-[#14452f] hover:underline">
            luzayer.pro@gmail.com
          </a>.
        </p>
      </div>
    </div>
  );
}

import { getSupabaseAdmin } from "@/lib/supabase";
import { getLangFromCookie, requirePageRole } from "@/lib/auth";
import { getDictionary } from "@/lib/i18n";
import { formatDateTime } from "@/lib/utils";

export default async function AdminAuditLogsPage() {
  await requirePageRole(["super_admin", "admin"]);
  const lang = await getLangFromCookie();
  const dict = getDictionary(lang);

  const { data } = await getSupabaseAdmin()
    .from("audit_logs")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);

  const logs = data || [];

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[#14271e]">{dict.admin.auditLogs}</h2>
        <p className="text-xs text-[#5b665f]">
          {lang === "bn"
            ? "সকল গুরুত্বপূর্ণ প্রশাসনিক ও আর্থিক কার্যক্রমের অপরিবর্তনীয় রেকর্ড।"
            : "Immutable security log of administrative, auth, and financial actions."}
        </p>
      </div>

      <div className="card-surface overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#f7f8f6] font-semibold text-[#5b665f]">
            <tr>
              <th className="px-4 py-3">{dict.common.date}</th>
              <th className="px-4 py-3">Actor</th>
              <th className="px-4 py-3">Action</th>
              <th className="px-4 py-3">Entity</th>
              <th className="px-4 py-3">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#eef1ed]">
            {logs.map((l) => (
              <tr key={l.id}>
                <td className="px-4 py-2.5 whitespace-nowrap text-[#5b665f]">
                  {formatDateTime(l.created_at, lang)}
                </td>
                <td className="px-4 py-2.5 font-medium">{l.actor_phone || "system"}</td>
                <td className="px-4 py-2.5 font-mono font-semibold text-[#1b365d]">{l.action}</td>
                <td className="px-4 py-2.5">
                  {l.entity_type}
                  {l.entity_id ? ` #${l.entity_id}` : ""}
                </td>
                <td className="px-4 py-2.5 font-mono text-[11px] text-[#5b665f] max-w-xs truncate">
                  {l.details_json ? JSON.stringify(l.details_json) : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

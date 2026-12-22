import { getSupabaseAdmin } from "./supabase";

export async function getSettingsMap(): Promise<Record<string, string>> {
  try {
    const sb = getSupabaseAdmin();
    const { data, error } = await sb.from("system_settings").select("key, value");
    if (error || !data) return {};
    const map: Record<string, string> = {};
    for (const row of data) {
      map[String(row.key)] = String(row.value);
    }
    return map;
  } catch {
    return {};
  }
}

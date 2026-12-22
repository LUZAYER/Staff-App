import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const globalForSupabase = globalThis as unknown as {
  __sksSupabase?: SupabaseClient;
};

export function getSupabaseAdmin(): SupabaseClient {
  if (globalForSupabase.__sksSupabase) {
    return globalForSupabase.__sksSupabase;
  }

  const url =
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    "https://hfqabgvbvidkmybixkht.supabase.co";
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    "placeholder-key-for-build";

  const client = createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  globalForSupabase.__sksSupabase = client;
  return client;
}

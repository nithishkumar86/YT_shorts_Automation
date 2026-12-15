import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { SupabaseConfig } from "./env";

let client: SupabaseClient | null = null;
let clientKey = "";

/** One read-only client per server process (publishable key, no sessions). */
export function getSupabase(config: SupabaseConfig): SupabaseClient {
  const id = `${config.url}|${config.key}`;
  if (!client || clientKey !== id) {
    client = createClient(config.url, config.key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
    clientKey = id;
  }
  return client;
}

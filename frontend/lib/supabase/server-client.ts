import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { env } from "@/lib/env";

function requireSupabaseConfig() {
  const publishableKey = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!env.SUPABASE_URL || !publishableKey) throw new Error("Supabase server client is not configured.");
  return { url: env.SUPABASE_URL, anonKey: publishableKey };
}

export function createPublicSupabaseClient(): SupabaseClient<Database> {
  const { url, anonKey } = requireSupabaseConfig();
  return createClient<Database>(url, anonKey, { auth: { autoRefreshToken: false, persistSession: false } });
}

export function createServiceSupabaseClient(): SupabaseClient<Database> {
  const secretKey = env.SUPABASE_SECRET_KEY ?? env.SUPABASE_SERVICE_ROLE_KEY;
  if (!env.SUPABASE_URL || !secretKey) throw new Error("Supabase server secret is not configured.");
  return createClient<Database>(env.SUPABASE_URL, secretKey, { auth: { autoRefreshToken: false, persistSession: false } });
}

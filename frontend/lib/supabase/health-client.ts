import "server-only";
import { createClient } from "@supabase/supabase-js";
import { env } from "@/lib/env";
export function createHealthClient() {
  const publishableKey = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!env.SUPABASE_URL || !publishableKey) throw new Error("Supabase health check is not configured.");
  return createClient(env.SUPABASE_URL, publishableKey, { auth: { autoRefreshToken: false, persistSession: false } });
}

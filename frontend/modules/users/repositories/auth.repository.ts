import "server-only";
import { ApiException } from "@/lib/api";
import { createServiceSupabaseClient } from "@/lib/supabase/server-client";
import type { AuthUser } from "@/modules/users/services/custom-auth.service";

export async function loadProfileRoleForServer(userId: string) {
  const { data, error } = await createServiceSupabaseClient()
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw error;
  return data?.role ?? null;
}

export async function loadCustomerNotificationPreferences(userId: string) {
  const { data, error } = await createServiceSupabaseClient()
    .from("profiles")
    .select("whatsapp_opt_in,email_updates_opt_in")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function loadCustomerContactProfile(userId: string) {
  const { data, error } = await createServiceSupabaseClient()
    .from("profiles")
    .select("phone,phone_verified,email_verified")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function loadCustomerAccountProfile(userId: string) {
  const { data, error } = await createServiceSupabaseClient()
    .from("profiles")
    .select("id,full_name,email,phone,phone_verified,email_verified,created_at")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function updateCustomerFullName(userId: string, fullName: string) {
  const { data, error } = await createServiceSupabaseClient()
    .from("profiles")
    .update({ full_name: fullName, updated_at: new Date().toISOString() })
    .eq("id", userId)
    .select("id,full_name,email,phone,phone_verified,email_verified,created_at")
    .single();
  if (error) throw error;
  return data;
}

export async function saveCustomerNotificationPreferences(
  userId: string,
  input: { whatsapp_opt_in: boolean; email_updates_opt_in: boolean },
) {
  const { error } = await createServiceSupabaseClient()
    .from("profiles")
    .update({ ...input, whatsapp_consent_at: input.whatsapp_opt_in ? new Date().toISOString() : null })
    .eq("id", userId);
  if (error) throw error;
}

export function requireUser(user: AuthUser | null): AuthUser {
  if (!user) throw new ApiException("UNAUTHORIZED", "Sign in to continue.", 401);
  return user;
}

export async function requireAdminIdentity(user: AuthUser | null): Promise<AuthUser> {
  const signedIn = requireUser(user);
  const role = await loadProfileRoleForServer(signedIn.id);
  if (role !== "admin") throw new ApiException("FORBIDDEN", "Administrator access is required.", 403);
  return signedIn;
}

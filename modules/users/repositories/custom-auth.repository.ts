import "server-only";
import { ApiException } from "@/lib/api";
import { createServiceSupabaseClient } from "@/lib/supabase/server-client";

const db = () => createServiceSupabaseClient();

export type AuthProfileRow = {
  id: string;
  full_name: string;
  email: string | null;
  role: string;
  phone: string | null;
  phone_verified: boolean;
  email_verified: boolean;
  email_verified_at: string | null;
  created_at: string;
};

export async function findProfileById(userId: string) {
  const { data, error } = await db()
    .from("profiles")
    .select("id,full_name,email,role,phone,phone_verified,email_verified,email_verified_at,created_at")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw error;
  return data as AuthProfileRow | null;
}

export async function findProfileByEmail(email: string) {
  const normalized = email.trim().toLowerCase();
  const { data, error } = await db()
    .from("profiles")
    .select("id,full_name,email,role,phone,phone_verified,email_verified,email_verified_at,created_at")
    .ilike("email", normalized.replace(/[\\%_]/g, "\\$&"))
    .maybeSingle();
  if (error) throw error;
  return data as AuthProfileRow | null;
}

export async function findCredentialsByEmail(email: string) {
  const normalized = email.trim().toLowerCase();
  const { data, error } = await db()
    .from("auth_credentials")
    .select("user_id,email,password_hash,failed_attempts,locked_until")
    .ilike("email", normalized.replace(/[\\%_]/g, "\\$&"))
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function createCustomerAccount(input: {
  fullName: string;
  email: string;
  passwordHash: string;
}) {
  const normalized = input.email.trim().toLowerCase();
  const client = db();
  const { data: profile, error: profileError } = await client
    .from("profiles")
    .insert({
      full_name: input.fullName.trim(),
      email: normalized,
      role: "customer",
      email_verified: false,
      phone_verified: false,
      whatsapp_opt_in: false,
    })
    .select("id,full_name,email,role,phone,phone_verified,email_verified,email_verified_at,created_at")
    .single();
  if (profileError) throw profileError;

  const { error: credError } = await client.from("auth_credentials").insert({
    user_id: profile.id,
    email: normalized,
    password_hash: input.passwordHash,
  });
  if (credError) {
    await client.from("profiles").delete().eq("id", profile.id);
    throw credError;
  }

  return profile as AuthProfileRow;
}

export async function updateCredentialFailures(userId: string, failedAttempts: number, lockedUntil: string | null) {
  const { error } = await db()
    .from("auth_credentials")
    .update({
      failed_attempts: failedAttempts,
      locked_until: lockedUntil,
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", userId);
  if (error) throw error;
}

export async function updatePasswordHash(userId: string, passwordHash: string) {
  const { error } = await db()
    .from("auth_credentials")
    .update({
      password_hash: passwordHash,
      failed_attempts: 0,
      locked_until: null,
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", userId);
  if (error) throw error;
}

export async function markProfileEmailVerified(userId: string, email?: string) {
  const now = new Date().toISOString();
  const client = db();
  const updateFields: {
    email?: string;
    email_verified: boolean;
    email_verified_at: string;
    updated_at: string;
  } = {
    email_verified: true,
    email_verified_at: now,
    updated_at: now,
  };
  if (email) {
    const normalized = email.trim().toLowerCase();
    updateFields.email = normalized;
    await client
      .from("auth_credentials")
      .update({ email: normalized, updated_at: now })
      .eq("user_id", userId);
  }
  const { data, error } = await client
    .from("profiles")
    .update(updateFields)
    .eq("id", userId)
    .select("id,full_name,email,role,phone,phone_verified,email_verified,email_verified_at,created_at")
    .single();
  if (error) throw error;
  return data as AuthProfileRow;
}

export async function insertEmailToken(input: {
  userId: string | null;
  email: string;
  purpose: string;
  otpHash: string;
  linkTokenHash: string;
  expiresAt: string;
}) {
  const { data, error } = await db()
    .from("auth_email_tokens")
    .insert({
      user_id: input.userId,
      email: input.email.trim().toLowerCase(),
      purpose: input.purpose,
      otp_hash: input.otpHash,
      link_token_hash: input.linkTokenHash,
      expires_at: input.expiresAt,
    })
    .select("id,expires_at")
    .single();
  if (error) throw error;
  return data;
}

export async function findLatestActiveEmailToken(email: string, purpose: string) {
  const normalized = email.trim().toLowerCase();
  const { data, error } = await db()
    .from("auth_email_tokens")
    .select("*")
    .ilike("email", normalized.replace(/[\\%_]/g, "\\$&"))
    .eq("purpose", purpose)
    .is("consumed_at", null)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function findEmailTokenByLinkHash(linkTokenHash: string) {
  const { data, error } = await db()
    .from("auth_email_tokens")
    .select("*")
    .eq("link_token_hash", linkTokenHash)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function incrementEmailTokenAttempts(tokenId: string, nextAttempts: number) {
  const { error } = await db()
    .from("auth_email_tokens")
    .update({ attempts: nextAttempts })
    .eq("id", tokenId);
  if (error) throw error;
}

export async function consumeEmailToken(tokenId: string) {
  const { data, error } = await db()
    .from("auth_email_tokens")
    .update({ consumed_at: new Date().toISOString() })
    .eq("id", tokenId)
    .is("consumed_at", null)
    .select("id")
    .maybeSingle();
  if (error) throw error;
  // B-03: only the request which atomically consumed the row may authenticate.
  if (!data) throw new ApiException("TOKEN_INVALID", "Verification is invalid or has already been used.", 400);
}

export async function createAuthSession(input: {
  userId: string;
  role: "customer" | "admin";
  expiresAt: string;
}) {
  const { data, error } = await db()
    .from("auth_sessions")
    .insert({
      user_id: input.userId,
      role: input.role,
      expires_at: input.expiresAt,
    })
    .select("id,user_id,role,expires_at,created_at")
    .single();
  if (error) throw error;
  return data;
}

export async function findActiveAuthSession(sessionId: string) {
  const { data, error } = await db()
    .from("auth_sessions")
    .select("id,user_id,role,expires_at,revoked_at,created_at")
    .eq("id", sessionId)
    .is("revoked_at", null)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function revokeAuthSession(sessionId: string) {
  const { error } = await db()
    .from("auth_sessions")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", sessionId);
  if (error) throw error;
}

export async function revokeAllUserSessions(userId: string) {
  const { error } = await db()
    .from("auth_sessions")
    .update({ revoked_at: new Date().toISOString() })
    .eq("user_id", userId)
    .is("revoked_at", null);
  if (error) throw error;
}

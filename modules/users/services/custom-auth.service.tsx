import "server-only";
import { render } from "@react-email/render";
import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import { ApiException } from "@/lib/api";
import { env } from "@/lib/env";
import { getDefaultFromEmail, sendMail } from "@/lib/email/mailer";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import {
  EMAIL_PROOF_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  signEmailProofToken,
  signSessionToken,
  verifySessionToken,
  type SessionPayload,
} from "@/lib/auth/session";
import {
  generateEmailOtp,
  generateVerificationToken,
  hashAuthSecret,
  verifyHashedSecret,
} from "@/lib/auth/tokens";
import { AuthEmail, type AuthEmailPurpose } from "@/modules/users/templates/auth-email";
import * as repo from "@/modules/users/repositories/custom-auth.repository";

export type AuthUser = {
  id: string;
  email: string;
  full_name: string;
  role: "customer" | "admin";
  phone: string | null;
  phone_verified: boolean;
  email_verified: boolean;
  created_at: string;
};

export type ActiveSession = {
  user: AuthUser;
  session: SessionPayload;
};

const SESSION_MAX_AGE_CUSTOMER = 7 * 24 * 60 * 60;
const SESSION_MAX_AGE_ADMIN = 12 * 60 * 60;

export function buildCookieOptions(maxAgeSeconds: number) {
  const secure = env.NODE_ENV === "production" && env.NEXT_PUBLIC_APP_URL.startsWith("https://");
  return {
    httpOnly: true,
    secure,
    sameSite: "lax" as const,
    path: "/",
    maxAge: maxAgeSeconds,
  };
}

export function attachSessionCookie(
  response: NextResponse,
  token: string,
  role: "customer" | "admin",
) {
  const maxAge = role === "admin" ? SESSION_MAX_AGE_ADMIN : SESSION_MAX_AGE_CUSTOMER;
  response.cookies.set(SESSION_COOKIE_NAME, token, buildCookieOptions(maxAge));
}

export function clearSessionCookies(response: NextResponse) {
  response.cookies.set(SESSION_COOKIE_NAME, "", buildCookieOptions(0));
  response.cookies.set(EMAIL_PROOF_COOKIE_NAME, "", buildCookieOptions(0));
}

export async function issueSessionForProfile(profile: repo.AuthProfileRow) {
  const role: "customer" | "admin" = profile.role === "admin" ? "admin" : "customer";
  const maxAgeSeconds = role === "admin" ? SESSION_MAX_AGE_ADMIN : SESSION_MAX_AGE_CUSTOMER;
  const nowSeconds = Math.floor(Date.now() / 1000);
  const expSeconds = nowSeconds + maxAgeSeconds;
  const sessionRow = await repo.createAuthSession({
    userId: profile.id,
    role,
    expiresAt: new Date(expSeconds * 1000).toISOString(),
  });
  const token = await signSessionToken({
    sid: sessionRow.id,
    uid: profile.id,
    role,
    email: profile.email ?? "",
    iat: nowSeconds,
    exp: expSeconds,
  });

  const user: AuthUser = {
    id: profile.id,
    email: profile.email ?? "",
    full_name: profile.full_name,
    role,
    phone: profile.phone,
    phone_verified: profile.phone_verified,
    email_verified: profile.email_verified,
    created_at: profile.created_at,
  };

  return { token, role, user, maxAgeSeconds };
}

export async function getActiveAuthSession(): Promise<ActiveSession | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const payload = await verifySessionToken(rawToken);
  if (!payload) return null;

  const sessionRow = await repo.findActiveAuthSession(payload.sid);
  if (!sessionRow) return null;
  if (new Date(sessionRow.expires_at).getTime() <= Date.now()) return null;

  const profile = await repo.findProfileById(payload.uid);
  if (!profile) return null;

  const role: "customer" | "admin" = profile.role === "admin" ? "admin" : "customer";
  return {
    user: {
      id: profile.id,
      email: profile.email ?? payload.email,
      full_name: profile.full_name,
      role,
      phone: profile.phone,
      phone_verified: profile.phone_verified,
      email_verified: profile.email_verified,
      created_at: profile.created_at,
    },
    session: payload,
  };
}

export async function revokeCurrentSession() {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const payload = await verifySessionToken(rawToken);
  if (payload?.sid) {
    await repo.revokeAuthSession(payload.sid).catch(() => {});
  }
}

export async function sendAuthChallengeEmail(input: {
  userId: string | null;
  email: string;
  purpose: AuthEmailPurpose;
  origin?: string;
}) {
  const normalizedEmail = input.email.trim().toLowerCase();
  const otpCode = generateEmailOtp();
  const linkToken = generateVerificationToken();
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

  await repo.insertEmailToken({
    userId: input.userId,
    email: normalizedEmail,
    purpose: input.purpose,
    otpHash: hashAuthSecret(otpCode),
    linkTokenHash: hashAuthSecret(linkToken),
    expiresAt,
  });

  const baseUrl = (input.origin || env.NEXT_PUBLIC_APP_URL).replace(/\/+$/, "");
  const confirmUrl =
    input.purpose === "password_reset"
      ? `${baseUrl}/reset-password?token=${encodeURIComponent(linkToken)}`
      : `${baseUrl}/auth/confirm?token=${encodeURIComponent(linkToken)}`;

  const subjectMap: Record<AuthEmailPurpose, string> = {
    signup_verify: `Vekara — Confirm your account (OTP: ${otpCode})`,
    login_otp: `Vekara — Your sign-in OTP is ${otpCode}`,
    password_reset: `Vekara — Reset your password (OTP: ${otpCode})`,
    email_change: `Vekara — Confirm your new email (OTP: ${otpCode})`,
  };

  const html = await render(
    <AuthEmail
      purpose={input.purpose}
      otpCode={otpCode}
      confirmUrl={confirmUrl}
      recipientEmail={normalizedEmail}
    />,
  );
  const text = `Vekara Verification Code: ${otpCode}\nConfirm via link: ${confirmUrl}\nExpires in 15 minutes.`;

  try {
    await sendMail({
      to: normalizedEmail,
      from: getDefaultFromEmail(),
      subject: subjectMap[input.purpose],
      html,
      text,
    });
  } catch {
    throw new ApiException(
      "EMAIL_DELIVERY_FAILED",
      "Could not send verification email right now. Please check your email address and try again.",
      502,
    );
  }

  return { sent: true, expires_in_seconds: 900 };
}

export async function signupCustomerWithEmail(input: {
  fullName: string;
  email: string;
  password: string;
  origin?: string;
}) {
  const normalizedEmail = input.email.trim().toLowerCase();
  const existing = await repo.findProfileByEmail(normalizedEmail);
  const passwordHash = await hashPassword(input.password);

  let userId: string;
  if (existing) {
    if (existing.email_verified) {
      throw new ApiException("ACCOUNT_EXISTS", "An account with this email already exists. Please sign in instead.", 409);
    }
    await repo.updatePasswordHash(existing.id, passwordHash);
    userId = existing.id;
  } else {
    const created = await repo.createCustomerAccount({
      fullName: input.fullName,
      email: normalizedEmail,
      passwordHash,
    });
    userId = created.id;
  }

  await sendAuthChallengeEmail({
    userId,
    email: normalizedEmail,
    purpose: "signup_verify",
    origin: input.origin,
  });

  return { verification_email_sent: true, email: normalizedEmail };
}

export async function loginWithEmailAndPassword(input: {
  email: string;
  password: string;
  origin?: string;
}) {
  const normalizedEmail = input.email.trim().toLowerCase();
  const creds = await repo.findCredentialsByEmail(normalizedEmail);
  if (!creds) {
    throw new ApiException("INVALID_CREDENTIALS", "Email or password is incorrect.", 401);
  }
  if (creds.locked_until && new Date(creds.locked_until).getTime() > Date.now()) {
    throw new ApiException("ACCOUNT_LOCKED", "Too many failed attempts. Please wait a few minutes or sign in with Email OTP.", 429);
  }

  const valid = await verifyPassword(input.password, creds.password_hash);
  if (!valid) {
    const nextFailures = creds.failed_attempts + 1;
    const lockedUntil = nextFailures >= 8 ? new Date(Date.now() + 10 * 60 * 1000).toISOString() : null;
    await repo.updateCredentialFailures(creds.user_id, nextFailures, lockedUntil);
    throw new ApiException("INVALID_CREDENTIALS", "Email or password is incorrect.", 401);
  }

  if (creds.failed_attempts > 0 || creds.locked_until) {
    await repo.updateCredentialFailures(creds.user_id, 0, null);
  }

  const profile = await repo.findProfileById(creds.user_id);
  if (!profile) {
    throw new ApiException("INVALID_CREDENTIALS", "Account profile could not be found.", 401);
  }

  if (!profile.email_verified) {
    await sendAuthChallengeEmail({
      userId: profile.id,
      email: normalizedEmail,
      purpose: "signup_verify",
      origin: input.origin,
    });
    return {
      authenticated: false as const,
      needs_verification: true as const,
      email: normalizedEmail,
    };
  }

  const issued = await issueSessionForProfile(profile);
  return {
    authenticated: true as const,
    needs_verification: false as const,
    is_admin: issued.role === "admin",
    ...issued,
  };
}

export async function sendLoginOrVerifyOtpToEmail(input: {
  email: string;
  purpose: "login_otp" | "signup_verify" | "password_reset";
  origin?: string;
  allowUnregisteredGuest?: boolean;
}) {
  const normalizedEmail = input.email.trim().toLowerCase();
  const profile = await repo.findProfileByEmail(normalizedEmail);

  if (!profile && !input.allowUnregisteredGuest) {
    if (input.purpose === "password_reset") {
      return { sent: true, message: "If that account exists, reset instructions were sent." };
    }
    throw new ApiException("ACCOUNT_NOT_FOUND", "No account exists with this email. Create an account first.", 404);
  }

  await sendAuthChallengeEmail({
    userId: profile?.id ?? null,
    email: normalizedEmail,
    purpose: input.purpose,
    origin: input.origin,
  });

  return { sent: true, email: normalizedEmail };
}

export async function verifyEmailOtpChallenge(input: {
  email: string;
  code: string;
  purpose?: AuthEmailPurpose;
}) {
  const normalizedEmail = input.email.trim().toLowerCase();
  const tokenRow = input.purpose
    ? await repo.findLatestActiveEmailToken(normalizedEmail, input.purpose)
    : (await repo.findLatestActiveEmailToken(normalizedEmail, "login_otp")) ??
      (await repo.findLatestActiveEmailToken(normalizedEmail, "signup_verify"));

  if (!tokenRow) {
    throw new ApiException("OTP_INVALID", "Verification code is invalid or expired. Request a new OTP.", 400);
  }
  if (new Date(tokenRow.expires_at).getTime() <= Date.now()) {
    throw new ApiException("OTP_EXPIRED", "Verification code has expired. Request a new OTP.", 400);
  }
  if (tokenRow.attempts >= 5) {
    throw new ApiException("OTP_LOCKED", "Too many invalid attempts. Request a new OTP.", 429);
  }

  if (!verifyHashedSecret(input.code.trim(), tokenRow.otp_hash)) {
    await repo.incrementEmailTokenAttempts(tokenRow.id, tokenRow.attempts + 1);
    throw new ApiException("OTP_INVALID", "Incorrect 6-digit code. Check your email inbox.", 400);
  }

  await repo.consumeEmailToken(tokenRow.id);

  if (tokenRow.user_id) {
    const verifiedProfile = await repo.markProfileEmailVerified(tokenRow.user_id);
    const issued = await issueSessionForProfile(verifiedProfile);
    const proof = await signEmailProofToken(normalizedEmail);
    return {
      authenticated: true,
      email_proof: proof,
      ...issued,
    };
  }

  const proof = await signEmailProofToken(normalizedEmail);
  return {
    authenticated: false,
    email_verified: true,
    email: normalizedEmail,
    email_proof: proof,
    token: null,
    user: null,
    role: "customer" as const,
  };
}

export async function confirmEmailByLinkToken(rawToken: string) {
  const tokenRow = await repo.findEmailTokenByLinkHash(hashAuthSecret(rawToken.trim()));
  if (!tokenRow || tokenRow.consumed_at) {
    throw new ApiException("TOKEN_INVALID", "This confirmation link is invalid or has already been used.", 400);
  }
  if (new Date(tokenRow.expires_at).getTime() <= Date.now()) {
    throw new ApiException("TOKEN_EXPIRED", "This confirmation link has expired. Request a new verification email.", 400);
  }

  if (tokenRow.purpose === "password_reset") {
    return {
      verified: true,
      purpose: "password_reset" as const,
      email: tokenRow.email,
      issued: null,
    };
  }

  await repo.consumeEmailToken(tokenRow.id);

  if (!tokenRow.user_id) {
    const proof = await signEmailProofToken(tokenRow.email);
    return {
      verified: true,
      purpose: tokenRow.purpose as AuthEmailPurpose,
      email: tokenRow.email,
      email_proof: proof,
      issued: null,
    };
  }

  const verifiedProfile =
    tokenRow.purpose === "email_change"
      ? await repo.markProfileEmailVerified(tokenRow.user_id, tokenRow.email)
      : await repo.markProfileEmailVerified(tokenRow.user_id);

  const issued = await issueSessionForProfile(verifiedProfile);
  const proof = await signEmailProofToken(verifiedProfile.email ?? tokenRow.email);

  return {
    verified: true,
    purpose: tokenRow.purpose as AuthEmailPurpose,
    email: verifiedProfile.email ?? tokenRow.email,
    email_proof: proof,
    issued,
  };
}

export async function completePasswordReset(input: {
  token?: string;
  email?: string;
  code?: string;
  newPassword: string;
}) {
  const newHash = await hashPassword(input.newPassword);

  if (input.token) {
    const tokenRow = await repo.findEmailTokenByLinkHash(hashAuthSecret(input.token.trim()));
    if (!tokenRow || tokenRow.consumed_at || tokenRow.purpose !== "password_reset") {
      throw new ApiException("TOKEN_INVALID", "Password reset link is invalid or already used.", 400);
    }
    if (new Date(tokenRow.expires_at).getTime() <= Date.now() || !tokenRow.user_id) {
      throw new ApiException("TOKEN_EXPIRED", "Password reset link has expired. Request a new one.", 400);
    }
    await repo.consumeEmailToken(tokenRow.id);
    await repo.updatePasswordHash(tokenRow.user_id, newHash);
    await repo.markProfileEmailVerified(tokenRow.user_id);
    await repo.revokeAllUserSessions(tokenRow.user_id);
    return { updated: true, email: tokenRow.email };
  }

  if (input.email && input.code) {
    const normalizedEmail = input.email.trim().toLowerCase();
    const tokenRow = await repo.findLatestActiveEmailToken(normalizedEmail, "password_reset");
    if (!tokenRow || !tokenRow.user_id) {
      throw new ApiException("OTP_INVALID", "Reset code is invalid or expired.", 400);
    }
    if (new Date(tokenRow.expires_at).getTime() <= Date.now()) {
      throw new ApiException("OTP_EXPIRED", "Reset code expired. Request a new reset email.", 400);
    }
    if (tokenRow.attempts >= 5) {
      throw new ApiException("OTP_LOCKED", "Too many invalid attempts. Request a new reset email.", 429);
    }
    if (!verifyHashedSecret(input.code.trim(), tokenRow.otp_hash)) {
      await repo.incrementEmailTokenAttempts(tokenRow.id, tokenRow.attempts + 1);
      throw new ApiException("OTP_INVALID", "Incorrect 6-digit reset OTP.", 400);
    }
    await repo.consumeEmailToken(tokenRow.id);
    await repo.updatePasswordHash(tokenRow.user_id, newHash);
    await repo.markProfileEmailVerified(tokenRow.user_id);
    await repo.revokeAllUserSessions(tokenRow.user_id);
    return { updated: true, email: tokenRow.email };
  }

  throw new ApiException("VALIDATION_ERROR", "Use the reset link or OTP sent to your email.", 400);
}

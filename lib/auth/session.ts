export const SESSION_COOKIE_NAME = "vekara_session";
export const EMAIL_PROOF_COOKIE_NAME = "vekara_email_verified";

export type SessionPayload = {
  sid: string;
  uid: string;
  role: "customer" | "admin";
  email: string;
  iat: number;
  exp: number;
};

type EmailProofPayload = {
  email: string;
  iat: number;
  exp: number;
};

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(input: string): Uint8Array | null {
  try {
    const padded = input.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(input.length / 4) * 4, "=");
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

function getSigningSecret(): string {
  const explicit = process.env.AUTH_SESSION_SECRET?.trim();
  if (explicit && explicit.length >= 16) return explicit;
  const fallback = (process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  if (fallback) return fallback;
  if (process.env.NODE_ENV !== "production") return "vekara-dev-fallback-session-secret";
  throw new Error("AUTH_SESSION_SECRET is not configured.");
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

async function signRawPayload(encodedPayload: string, secret: string): Promise<string> {
  const key = await importHmacKey(secret);
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(encodedPayload));
  return toBase64Url(new Uint8Array(signature));
}

async function verifyRawToken<T>(token: string | undefined, secret: string): Promise<T | null> {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encodedPayload, encodedSig] = parts;
  if (!encodedPayload || !encodedSig) return null;
  const sigBytes = fromBase64Url(encodedSig);
  const payloadBytes = fromBase64Url(encodedPayload);
  if (!sigBytes || !payloadBytes) return null;

  const key = await importHmacKey(secret);
  const valid = await crypto.subtle.verify(
    "HMAC",
    key,
    sigBytes.buffer as ArrayBuffer,
    new TextEncoder().encode(encodedPayload),
  );
  if (!valid) return null;

  try {
    return JSON.parse(new TextDecoder().decode(payloadBytes)) as T;
  } catch {
    return null;
  }
}

export async function signSessionToken(payload: SessionPayload, secret = getSigningSecret()): Promise<string> {
  const encodedPayload = toBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const signature = await signRawPayload(encodedPayload, secret);
  return `${encodedPayload}.${signature}`;
}

export async function verifySessionToken(token: string | undefined, secret = getSigningSecret()): Promise<SessionPayload | null> {
  const parsed = await verifyRawToken<SessionPayload>(token, secret);
  if (!parsed) return null;
  if (
    typeof parsed.sid !== "string" ||
    typeof parsed.uid !== "string" ||
    (parsed.role !== "customer" && parsed.role !== "admin") ||
    typeof parsed.email !== "string" ||
    typeof parsed.iat !== "number" ||
    typeof parsed.exp !== "number"
  ) {
    return null;
  }
  const nowSeconds = Math.floor(Date.now() / 1000);
  if (parsed.exp <= nowSeconds) return null;
  return parsed;
}

export async function signEmailProofToken(email: string, secret = getSigningSecret()): Promise<string> {
  const nowSeconds = Math.floor(Date.now() / 1000);
  const payload: EmailProofPayload = {
    email: email.trim().toLowerCase(),
    iat: nowSeconds,
    exp: nowSeconds + 900,
  };
  const encodedPayload = toBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const signature = await signRawPayload(encodedPayload, secret);
  return `${encodedPayload}.${signature}`;
}

export async function verifyEmailProofToken(
  token: string | undefined,
  expectedEmail: string,
  secret = getSigningSecret(),
): Promise<boolean> {
  const parsed = await verifyRawToken<EmailProofPayload>(token, secret);
  if (!parsed) return false;
  const nowSeconds = Math.floor(Date.now() / 1000);
  return (
    parsed.exp > nowSeconds &&
    parsed.email.trim().toLowerCase() === expectedEmail.trim().toLowerCase()
  );
}

import "server-only";
import { createHash, randomBytes } from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";
import { clientAddressKey } from "@/lib/security/request";
import { createChatSession, findSessionByTokenHash, type ChatSessionRecord } from "./repo";

export const CHAT_SESSION_COOKIE = "vk_chat_sid";
export const CHAT_SESSION_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

export function hashChatToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function hashDailyIp(ipKey: string, date: Date = new Date()): string {
  const daySalt = date.toISOString().slice(0, 10);
  return createHash("sha256").update(`${ipKey}:${daySalt}`).digest("hex");
}

export function generateChatSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

export interface ResolvedChatSession {
  session: ChatSessionRecord;
  newCookieToken: string | null;
  ipHash: string;
}

export async function resolveExistingChatSession(request: NextRequest): Promise<ChatSessionRecord | null> {
  const token = request.cookies.get(CHAT_SESSION_COOKIE)?.value?.trim();
  if (!token || token.length < 16) {
    return null;
  }
  return findSessionByTokenHash(hashChatToken(token));
}

export async function getOrCreateChatSession(
  request: NextRequest,
  userId: string | null,
): Promise<ResolvedChatSession> {
  const ipHash = hashDailyIp(clientAddressKey(request));
  const existingToken = request.cookies.get(CHAT_SESSION_COOKIE)?.value?.trim();

  if (existingToken && existingToken.length >= 16) {
    const existing = await findSessionByTokenHash(hashChatToken(existingToken));
    if (existing) {
      return { session: existing, newCookieToken: null, ipHash };
    }
  }

  const rawToken = generateChatSessionToken();
  const created = await createChatSession({
    tokenHash: hashChatToken(rawToken),
    userId,
    ipHash,
  });

  return {
    session: created,
    newCookieToken: rawToken,
    ipHash,
  };
}

export function attachChatSessionCookie(response: NextResponse, rawToken: string): void {
  response.cookies.set({
    name: CHAT_SESSION_COOKIE,
    value: rawToken,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: CHAT_SESSION_MAX_AGE_SECONDS,
  });
}

import { randomBytes } from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";
const COOKIE_NAME = "vekara_cart_session";
export function getOrCreateGuestCartSession(request: NextRequest): { token: string; isNew: boolean } {
  const existing = request.cookies.get(COOKIE_NAME)?.value;
  if (existing && /^[a-f0-9]{64}$/.test(existing)) return { token: existing, isNew: false };
  return { token: randomBytes(32).toString("hex"), isNew: true };
}
export function setGuestCartCookie(response: NextResponse, token: string) {
  const secureCookies = process.env.NODE_ENV === "production" && (process.env.NEXT_PUBLIC_APP_URL ?? "").startsWith("https://");
  response.cookies.set(COOKIE_NAME, token, { httpOnly: true, sameSite: "lax", secure: secureCookies, path: "/", maxAge: 60 * 60 * 24 * 30 });
}

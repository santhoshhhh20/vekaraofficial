import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { NextResponse } from "next/server";
import { env } from "@/lib/env";
const COOKIE = "vekara_phone_verified";
function signature(value: string) { const secretKey = env.SUPABASE_SECRET_KEY ?? env.SUPABASE_SERVICE_ROLE_KEY; if (!secretKey) throw new Error("Phone verification is not configured."); return createHmac("sha256", secretKey).update(value).digest("hex"); }
export function setPhoneProof(response: NextResponse, phone: string) { const expires = Date.now() + 5 * 60 * 1000; const value = `${phone}|${expires}`; const secureCookies = env.NODE_ENV === "production" && env.NEXT_PUBLIC_APP_URL.startsWith("https://"); response.cookies.set(COOKIE, `${value}|${signature(value)}`, { httpOnly: true, secure: secureCookies, sameSite: "strict", path: "/", maxAge: 300 }); }
export function hasPhoneProof(cookie: string | undefined, phone: string) { if (!cookie) return false; const parts = cookie.split("|"); if (parts.length !== 3 || parts[0] !== phone || !/^\d+$/.test(parts[1]!)) return false; const expires = Number(parts[1]); if (expires < Date.now() || expires > Date.now() + 5 * 60 * 1000) return false; const expected = signature(`${parts[0]}|${parts[1]}`); const got = parts[2]!; return got.length === expected.length && timingSafeEqual(Buffer.from(got), Buffer.from(expected)); }

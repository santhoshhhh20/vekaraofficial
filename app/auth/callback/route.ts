import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const token = url.searchParams.get("token");
  if (token) {
    return NextResponse.redirect(new URL(`/auth/confirm?token=${encodeURIComponent(token)}`, url));
  }
  return NextResponse.redirect(new URL("/login?reason=link-expired", url));
}

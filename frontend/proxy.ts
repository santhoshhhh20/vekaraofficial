import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth/session";
import { hasTrustedOriginHeader, requiresTrustedOriginHeader } from "@/lib/security/proxy-headers";
import { blocksDemoAccount, blocksDemoPurchase, isDemoEmptyCartRead, isDemoGuestWishlistRead, isVercelDemo } from "@/lib/demo-mode";
import { apiError, apiSuccess } from "@/lib/api";

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  if (isVercelDemo(process.env.VERCEL)) {
    if (isDemoEmptyCartRead(path, request.method)) return apiSuccess({ items: [], subtotal_paise: 0 });
    if (isDemoGuestWishlistRead(path, request.method)) return apiSuccess({ authenticated: false, product_ids: [] });
    if (blocksDemoPurchase(path, request.method) || blocksDemoAccount(path)) {
      if (!path.startsWith("/api/")) return NextResponse.redirect(new URL("/demo", request.url));
      return apiError("DEMO_ACTION_DISABLED", "Accounts and purchases are unavailable in this demo.", 503);
    }
  }
  // The origin secret protects the separate Railway origin. Workers and Vercel
  // receive public requests directly and have no upstream origin to authenticate.
  if (requiresTrustedOriginHeader(process.env.NODE_ENV, process.env.VEKARA_DEPLOYMENT_TARGET, process.env.VERCEL)) {
    const secret = process.env.CLOUDFLARE_ORIGIN_SECRET;
    if (!secret) return NextResponse.json({ ok: false, data: null, error: { code: "ORIGIN_NOT_CONFIGURED", message: "Origin access is not configured." } }, { status: 503 });
    if (!hasTrustedOriginHeader(request.headers, secret)) {
      return NextResponse.json({ ok: false, data: null, error: { code: "ORIGIN_FORBIDDEN", message: "Origin access is forbidden." } }, { status: 403 });
    }
  }
  // Redirects use the configured site origin; forwarded host/proto may be
  // supplied by a client reaching the Railway domain directly.
  const canonicalBase = new URL(process.env.NEXT_PUBLIC_APP_URL ?? "https://vekara.in");
  if (path === "/admin/login") {
    return NextResponse.next({ request });
  }
  if (!["/admin", "/account", "/checkout", "/orders"].some((prefix) => path.startsWith(prefix))) {
    return NextResponse.next({ request });
  }

  const rawSession = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(rawSession);

  if (
    !session &&
    (path.startsWith("/account") ||
      (path.startsWith("/orders/") && path !== "/orders/") ||
      (path.startsWith("/checkout") &&
        !/^[a-f0-9]{64}$/.test(request.cookies.get("vekara_cart_session")?.value ?? "")))
  ) {
    return NextResponse.redirect(new URL(`/login?next=${encodeURIComponent(path)}`, canonicalBase));
  }

  if (path.startsWith("/checkout") || path.startsWith("/account") || path === "/orders" || path === "/orders/") {
    return NextResponse.next({ request });
  }

  if (path.startsWith("/orders") && session) {
    return NextResponse.next({ request });
  }

  if (!path.startsWith("/admin")) {
    return NextResponse.next({ request });
  }

  if (!session) {
    return NextResponse.redirect(new URL(`/admin/login?next=${encodeURIComponent(path)}`, canonicalBase));
  }

  if (session.role !== "admin") {
    return NextResponse.redirect(new URL("/", canonicalBase));
  }

  const nowSeconds = Math.floor(Date.now() / 1000);
  if (nowSeconds - session.iat > 12 * 60 * 60) {
    return NextResponse.redirect(new URL("/admin/login?reason=session-expired", canonicalBase));
  }

  return NextResponse.next({ request });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/health/live).*)"],
};

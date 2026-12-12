/** Public staging sites are browse-only, regardless of host. */
export function isStagingDemo(vercel?: string, demoMode?: string): boolean {
  return vercel === "1" || demoMode === "1";
}

export function blocksDemoApiMutation(pathname: string, method: string): boolean {
  return pathname.startsWith("/api/") && !["GET", "HEAD", "OPTIONS"].includes(method.toUpperCase());
}

export function blocksDemoPurchase(pathname: string, method: string): boolean {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (path === "/cart" || path.startsWith("/cart/")) return true;
  if (path === "/checkout" || path.startsWith("/checkout/")) return true;
  if (["/api/cart", "/api/checkout", "/api/payments", "/api/webhooks/cashfree", "/api/cron/payments"].some(
    (prefix) => path === prefix || path.startsWith(`${prefix}/`),
  )) return !(path === "/api/cart" && method.toUpperCase() === "GET");
  return (path === "/api/orders" || path.startsWith("/api/orders/")) && !["GET", "HEAD", "OPTIONS"].includes(method.toUpperCase());
}

export function isDemoEmptyCartRead(pathname: string, method: string): boolean {
  return pathname.replace(/\/+$/, "") === "/api/cart" && method.toUpperCase() === "GET";
}

export function isDemoGuestWishlistRead(pathname: string, method: string): boolean {
  return pathname.replace(/\/+$/, "") === "/api/account/wishlist" && method.toUpperCase() === "GET";
}

export function blocksDemoAccount(pathname: string): boolean {
  const path = pathname.replace(/\/+$/, "") || "/";
  return ["/admin", "/account", "/orders", "/login", "/reset-password", "/api/admin", "/api/account", "/api/auth"].some(
    (prefix) => path === prefix || path.startsWith(`${prefix}/`),
  );
}

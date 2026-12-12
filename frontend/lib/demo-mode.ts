/** Vercel Hobby hosts a noncommercial preview of VEKARA. */
export function isVercelDemo(vercel?: string): boolean {
  return vercel === "1";
}

export function blocksDemoPurchase(pathname: string, method: string): boolean {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (path === "/checkout" || path.startsWith("/checkout/")) return true;
  if (["/api/checkout", "/api/payments", "/api/webhooks/cashfree", "/api/cron/payments"].some(
    (prefix) => path === prefix || path.startsWith(`${prefix}/`),
  )) return true;
  return (path === "/api/orders" || path.startsWith("/api/orders/")) && !["GET", "HEAD", "OPTIONS"].includes(method.toUpperCase());
}

export function blocksDemoAccount(pathname: string): boolean {
  const path = pathname.replace(/\/+$/, "") || "/";
  return ["/admin", "/account", "/orders", "/login", "/reset-password", "/api/admin", "/api/account", "/api/auth"].some(
    (prefix) => path === prefix || path.startsWith(`${prefix}/`),
  );
}

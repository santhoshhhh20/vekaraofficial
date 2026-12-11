import "server-only";
import { Cashfree, CFEnvironment } from "cashfree-pg";
import { ApiException } from "@/lib/api";
import { env } from "@/lib/env";

export const CASHFREE_API_VERSION = "2026-01-01";
export type CashfreeMode = "sandbox" | "production";
export function cashfreeMode(): CashfreeMode {
  if (!env.CASHFREE_BASE_URL) throw new ApiException("PAYMENT_NOT_CONFIGURED", "Payment service is not configured.", 503);
  return env.CASHFREE_BASE_URL.toLowerCase().includes("sandbox") ? "sandbox" : "production";
}
export function cashfreeClient() {
  if (!env.CASHFREE_APP_ID || !env.CASHFREE_SECRET_KEY) throw new ApiException("PAYMENT_NOT_CONFIGURED", "Payment service is not configured.", 503);
  const client = new Cashfree(cashfreeMode() === "sandbox" ? CFEnvironment.SANDBOX : CFEnvironment.PRODUCTION, env.CASHFREE_APP_ID, env.CASHFREE_SECRET_KEY);
  client.XApiVersion = CASHFREE_API_VERSION;
  return client;
}

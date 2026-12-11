import { describe, expect, it } from "vitest";
import { validateProductionConfig, validatePublicBuildConfig } from "../../scripts/verify-production.mjs";

const valid = {
  NODE_ENV: "production", TRUSTED_PROXY_HEADERS: "true",
  SUPABASE_URL: "https://project.supabase.co", NEXT_PUBLIC_SUPABASE_URL: "https://project.supabase.co",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "public", SUPABASE_SECRET_KEY: "server-secret",
  AUTH_SESSION_SECRET: "a".repeat(32), CLOUDFLARE_ORIGIN_SECRET: "b".repeat(32),
  CASHFREE_APP_ID: "app", CASHFREE_SECRET_KEY: "server-secret", CASHFREE_WEBHOOK_SECRET: "server-secret",
  CASHFREE_BASE_URL: "https://api.cashfree.com/pg", CRON_SECRET: "server-secret",
  REDIS_URL: "redis://redis.railway.internal:6379", ADAPTION_API_KEY: "server-secret",
  SENTRY_DSN: "https://example@sentry.example/1", NEXT_PUBLIC_APP_URL: "https://vekara.in",
  NEXT_PUBLIC_SENTRY_DSN: "https://example@sentry.example/1",
  SENTRY_ENVIRONMENT: "production", NEXT_PUBLIC_SENTRY_ENVIRONMENT: "production",
  SENTRY_RELEASE: "test-release", NEXT_PUBLIC_SENTRY_RELEASE: "test-release",
  SENDGRID_API_KEY: "server-secret", SENDGRID_FROM_EMAIL: "sender@example.com",
  SMTP_HOST: "smtp.gmail.com", SMTP_USER: "sender@example.com", SMTP_PASS: "server-secret", SMTP_FROM_EMAIL: "sender@example.com",
  TWILIO_ACCOUNT_SID: "sid", TWILIO_AUTH_TOKEN: "server-secret", TWILIO_WHATSAPP_FROM: "whatsapp:+1234567890",
  TWILIO_VERIFY_SERVICE_SID: "verify-sid", TWILIO_STATUS_CALLBACK_URL: "https://vekara.in/api/webhooks/twilio/status",
  GOOGLE_SERVICE_ACCOUNT_JSON: "{}", GOOGLE_SHEET_ID: "sheet", GOOGLE_PLACES_API_KEY: "server-secret", GOOGLE_PLACE_ID: "place",
};

describe("production environment checks", () => {
  it("accepts a complete production configuration", () => expect(validateProductionConfig(valid)).toEqual([]));
  it("requires public Supabase values during Docker build", () => {
    expect(validatePublicBuildConfig(valid)).toEqual([]);
    expect(validatePublicBuildConfig({ NEXT_PUBLIC_APP_URL: "https://vekara.in" }).join(" ")).toContain("NEXT_PUBLIC_SUPABASE_URL");
  });
  it("rejects unsafe provider modes and exposed secrets without echoing values", () => {
    const errors = validateProductionConfig({ ...valid, CASHFREE_BASE_URL: "https://sandbox.cashfree.com/pg", NEXT_PUBLIC_CASHFREE_SECRET_KEY: "never-print-this" });
    expect(errors.join(" ")).toContain("CASHFREE_BASE_URL");
    expect(errors.join(" ")).toContain("NEXT_PUBLIC_CASHFREE_SECRET_KEY");
    expect(errors.join(" ")).not.toContain("never-print-this");
  });
});

import "server-only";
import { z } from "zod";
const optionalUrl = z.preprocess((value) => value === "" ? undefined : value, z.string().url().optional());
const optionalString = z.preprocess((value) => value === "" ? undefined : value, z.string().optional());
const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  SUPABASE_URL: optionalUrl, NEXT_PUBLIC_SUPABASE_URL: optionalUrl, NEXT_PUBLIC_SUPABASE_ANON_KEY: optionalString, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: optionalString, SUPABASE_SECRET_KEY: optionalString, SUPABASE_SERVICE_ROLE_KEY: optionalString,
  DATABASE_URL: optionalString, DIRECT_URL: optionalString,
  CASHFREE_APP_ID: optionalString, CASHFREE_SECRET_KEY: optionalString, CASHFREE_BASE_URL: optionalUrl, CASHFREE_WEBHOOK_SECRET: optionalString,
  TWILIO_ACCOUNT_SID: optionalString, TWILIO_AUTH_TOKEN: optionalString, TWILIO_WHATSAPP_FROM: optionalString, TWILIO_VERIFY_SERVICE_SID: optionalString,
  TWILIO_WHATSAPP_SANDBOX_FROM: optionalString,
  TWILIO_STATUS_CALLBACK_URL: optionalUrl,
  SENDGRID_API_KEY: optionalString, SENDGRID_FROM_EMAIL: optionalString,
  SMTP_HOST: optionalString,
  SMTP_PORT: z.preprocess((value) => (value === "" || value === undefined ? undefined : Number(value)), z.number().int().min(1).max(65535).optional()),
  SMTP_USER: optionalString, SMTP_PASS: optionalString, SMTP_FROM_EMAIL: optionalString,
  NEXT_PUBLIC_MAILPIT_URL: optionalUrl,
  AUTH_SESSION_SECRET: optionalString,
  GOOGLE_SERVICE_ACCOUNT_JSON: optionalString, GOOGLE_SHEET_ID: optionalString, CRON_SECRET: optionalString,
  GOOGLE_PLACES_API_KEY: optionalString, GOOGLE_PLACE_ID: optionalString,
  SENTRY_DSN: optionalUrl, NEXT_PUBLIC_SENTRY_DSN: optionalUrl,
  NEXT_PUBLIC_APP_URL: z.preprocess((value) => value === "" ? undefined : value, z.string().url().default("http://localhost:3000")),
  APP_VERSION: z.preprocess((value) => value === "" ? undefined : value, z.string().default("0.1.0")),
  ADAPTION_API_KEY: optionalString,
  ADAPTION_MODEL: z.preprocess((value) => value === "" || value === undefined ? "deepseek-v4-flash" : value, z.string().trim().min(1)),
  ADAPTION_BASE_URL: z.preprocess((value) => value === "" || value === undefined ? "https://api.prod.adaptionlabs.ai/api/v1" : value, z.string().url()),
  CHAT_ENABLED: z.preprocess((value) => value === "" || value === undefined ? "true" : String(value).trim().toLowerCase(), z.enum(["true", "false"]).transform((v) => v === "true")),
  CHAT_AI_TIMEOUT_MS: z.preprocess((value) => value === "" || value === undefined ? 15000 : Number(value), z.number().int().min(1000).max(60000)),
  TRUSTED_PROXY_HEADERS: z.preprocess((value) => value === "" || value === undefined ? "false" : String(value).trim().toLowerCase(), z.enum(["true", "false"]).transform((v) => v === "true")),
  CLOUDFLARE_ORIGIN_SECRET: optionalString,
  ADDITIONAL_ALLOWED_ORIGINS: optionalString,
  REDIS_URL: optionalString,
}).superRefine((values, context) => {
  const serverOnlyVariables = ["CLOUDFLARE_ORIGIN_SECRET","SUPABASE_SECRET_KEY","SUPABASE_SERVICE_ROLE_KEY","CASHFREE_APP_ID","CASHFREE_SECRET_KEY","CASHFREE_BASE_URL","CASHFREE_WEBHOOK_SECRET","TWILIO_ACCOUNT_SID","TWILIO_AUTH_TOKEN","TWILIO_WHATSAPP_FROM","TWILIO_WHATSAPP_SANDBOX_FROM","TWILIO_VERIFY_SERVICE_SID","TWILIO_STATUS_CALLBACK_URL","SENDGRID_API_KEY","SENDGRID_FROM_EMAIL","SMTP_HOST","SMTP_PORT","SMTP_USER","SMTP_PASS","SMTP_FROM_EMAIL","AUTH_SESSION_SECRET","GOOGLE_SERVICE_ACCOUNT_JSON","GOOGLE_SHEET_ID","GOOGLE_PLACES_API_KEY","GOOGLE_PLACE_ID","CRON_SECRET","SENTRY_DSN","ADAPTION_API_KEY","REDIS_URL"];
  for (const name of serverOnlyVariables) if (process.env[`NEXT_PUBLIC_${name}`]) {
    context.addIssue({ code: "custom", path: [`NEXT_PUBLIC_${name}`], message: `${name} must never use a NEXT_PUBLIC_ variable.` });
  }
  if (values.CASHFREE_BASE_URL && !["https://sandbox.cashfree.com/pg", "https://api.cashfree.com/pg"].includes(values.CASHFREE_BASE_URL.replace(/\/$/, ""))) {
    context.addIssue({ code: "custom", path: ["CASHFREE_BASE_URL"], message: "Use Cashfree's sandbox or production PG API base URL." });
  }
  if (values.GOOGLE_SERVICE_ACCOUNT_JSON) {
    try { JSON.parse(values.GOOGLE_SERVICE_ACCOUNT_JSON); }
    catch { context.addIssue({ code: "custom", path: ["GOOGLE_SERVICE_ACCOUNT_JSON"], message: "Must be valid JSON." }); }
  }
});
const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  const details = parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ");
  throw new Error(`Invalid environment configuration: ${details}`);
}
export const env = parsed.data;
export type Environment = typeof env;

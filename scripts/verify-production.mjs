import { pathToFileURL } from "node:url";

export function validatePublicBuildConfig(values) {
  const errors = [];
  for (const name of ["NEXT_PUBLIC_APP_URL", "NEXT_PUBLIC_SUPABASE_URL"]) {
    try { if (new URL(values[name]).protocol !== "https:") errors.push(`${name} must use HTTPS`); }
    catch { errors.push(`${name} must be a valid HTTPS URL`); }
  }
  if (!values.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY && !values.NEXT_PUBLIC_SUPABASE_ANON_KEY) errors.push("A Supabase public key is required at build time");
  if (values.NEXT_PUBLIC_MAILPIT_URL) errors.push("NEXT_PUBLIC_MAILPIT_URL must be unset in production");
  return errors;
}

export function validateProductionConfig(values) {
  const errors = [];
  const required = [
    "SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_URL", "AUTH_SESSION_SECRET",
    "CASHFREE_APP_ID", "CASHFREE_SECRET_KEY", "CASHFREE_WEBHOOK_SECRET",
    "CRON_SECRET", "REDIS_URL", "ADAPTION_API_KEY", "SENTRY_DSN", "NEXT_PUBLIC_SENTRY_DSN",
    "SENTRY_ENVIRONMENT", "NEXT_PUBLIC_SENTRY_ENVIRONMENT", "SENTRY_RELEASE", "NEXT_PUBLIC_SENTRY_RELEASE",
    "SENDGRID_API_KEY", "SENDGRID_FROM_EMAIL", "SMTP_HOST", "SMTP_USER", "SMTP_PASS", "SMTP_FROM_EMAIL",
    "TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_WHATSAPP_FROM", "TWILIO_VERIFY_SERVICE_SID", "TWILIO_STATUS_CALLBACK_URL",
    "GOOGLE_SERVICE_ACCOUNT_JSON", "GOOGLE_SHEET_ID", "GOOGLE_PLACES_API_KEY", "GOOGLE_PLACE_ID",
    "NEXT_PUBLIC_APP_URL", "CLOUDFLARE_ORIGIN_SECRET",
  ];
  for (const name of required) if (!values[name]?.trim()) errors.push(`${name} is required`);
  if (!values.SUPABASE_SECRET_KEY && !values.SUPABASE_SERVICE_ROLE_KEY) errors.push("A Supabase server key is required");
  if (!values.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY && !values.NEXT_PUBLIC_SUPABASE_ANON_KEY) errors.push("A Supabase public key is required");
  if (!(values.SENDGRID_API_KEY && values.SENDGRID_FROM_EMAIL) && !(values.SMTP_HOST && values.SMTP_FROM_EMAIL)) errors.push("An email transport is required");
  if (values.NODE_ENV !== "production") errors.push("NODE_ENV must be production");
  if (values.TRUSTED_PROXY_HEADERS !== "true") errors.push("TRUSTED_PROXY_HEADERS must be true behind Cloudflare");
  if (values.CHAT_ENABLED === "true" && !values.ADAPTION_API_KEY) errors.push("Chat requires ADAPTION_API_KEY");
  for (const name of ["SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_APP_URL", "SENTRY_DSN", "NEXT_PUBLIC_SENTRY_DSN", "TWILIO_STATUS_CALLBACK_URL"]) {
    if (!values[name]) continue;
    try { if (new URL(values[name]).protocol !== "https:") errors.push(`${name} must use HTTPS`); }
    catch { errors.push(`${name} is not a valid URL`); }
  }
  if (values.REDIS_URL) {
    try { if (!["redis:", "rediss:"].includes(new URL(values.REDIS_URL).protocol)) errors.push("REDIS_URL must use redis:// or rediss://"); }
    catch { errors.push("REDIS_URL is not a valid URL"); }
  }
  if (values.CASHFREE_BASE_URL !== "https://api.cashfree.com/pg") errors.push("CASHFREE_BASE_URL must select the production API");
  if (values.NEXT_PUBLIC_MAILPIT_URL) errors.push("NEXT_PUBLIC_MAILPIT_URL must be unset in production");
  if (values.AUTH_SESSION_SECRET && values.AUTH_SESSION_SECRET.length < 32) errors.push("AUTH_SESSION_SECRET must have at least 32 characters");
  if (values.CLOUDFLARE_ORIGIN_SECRET && values.CLOUDFLARE_ORIGIN_SECRET.length < 32) errors.push("CLOUDFLARE_ORIGIN_SECRET must have at least 32 characters");
  if (values.SENTRY_RELEASE && values.NEXT_PUBLIC_SENTRY_RELEASE && values.SENTRY_RELEASE !== values.NEXT_PUBLIC_SENTRY_RELEASE) errors.push("Sentry server and browser release IDs must match");
  if (values.GOOGLE_SERVICE_ACCOUNT_JSON) {
    try { JSON.parse(values.GOOGLE_SERVICE_ACCOUNT_JSON); }
    catch { errors.push("GOOGLE_SERVICE_ACCOUNT_JSON must be valid JSON"); }
  }
  for (const name of Object.keys(values)) {
    if (/^NEXT_PUBLIC_(?:CASHFREE|SUPABASE_SERVICE_ROLE|SUPABASE_SECRET|AUTH_SESSION_SECRET|CRON_SECRET|ADAPTION_API_KEY|TWILIO_AUTH_TOKEN|SENDGRID_API_KEY|SMTP_PASS|CLOUDFLARE_ORIGIN_SECRET)/.test(name) && values[name]) errors.push(`${name} exposes a server secret`);
  }
  return errors;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const publicBuild = process.argv.includes("--public-build");
  const errors = publicBuild ? validatePublicBuildConfig(process.env) : validateProductionConfig(process.env);
  if (errors.length) {
    console.error(JSON.stringify({ event: publicBuild ? "public_build_config_invalid" : "production_config_invalid", errors }));
    process.exitCode = 1;
  } else {
    console.log(JSON.stringify({ event: publicBuild ? "public_build_config_valid" : "production_config_valid", checked: "offline" }));
  }
}

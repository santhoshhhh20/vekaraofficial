# Vekara deployment runbook

## 1. Architecture overview

This is the existing Node deployment path: deploy the Next.js app from `frontend/` as one Node 22 standalone Docker service on Railway, behind Cloudflare. Use Railway Redis for disposable shared cache and Supabase from `backend/supabase/` for PostgreSQL, Storage, Realtime, RPCs, and Edge Functions. Run payment reconciliation as a separate one-shot Railway cron service. See [architecture](ARCHITECTURE-PRODUCTION.md). The free Cloudflare Workers candidate is tracked separately in [CLOUDFLARE-WORKERS.md](CLOUDFLARE-WORKERS.md).

## 2. Prerequisites

Use Node 22.12+, pnpm 11.25.0, Docker, the pinned Supabase CLI used by `backend/package.json`, a Git checkout with history, and a reviewed `main` branch. The Docker daemon was unavailable during initial preparation. Set up separate staging and production accounts/projects. Commands below are run from the repository root unless stated otherwise.

## 3. Required external accounts

Create and secure Cloudflare, Railway, Supabase, Cashfree, Adaption Labs, SendGrid, Gmail SMTP (optional fallback), Twilio, Google Cloud, and Sentry accounts. Use account MFA and least privilege. Assign owner contacts and billing alerts.

## 4. Local pre-deployment checks

```sh
pnpm --dir frontend install --frozen-lockfile
pnpm --dir frontend lint
pnpm --dir frontend typecheck
pnpm --dir frontend test:unit
pnpm --dir frontend build
pnpm --dir backend db:start
pnpm --dir backend db:reset
pnpm --dir backend test:db
pnpm --dir backend db:lint
pnpm --dir backend db:stop
docker build --build-arg NEXT_PUBLIC_APP_URL=https://vekara.in --build-arg NEXT_PUBLIC_SUPABASE_URL="$NEXT_PUBLIC_SUPABASE_URL" --build-arg NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY="$NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY" -t vekara:release frontend
```

Use staging credentials for Playwright/Cashfree sandbox tests. Pass `pnpm --dir frontend verify:production` only with production environment variables from the secret manager; it performs offline checks and prints variable names, never values. Do not run synthetic payment success as a substitute for Cashfree sandbox verification.

## 5. Supabase production setup

Create a separate project. Record project reference, region, API URL, publishable/anon key, and server secret in the deployment secret manager. Use the project API (Supabase JS) for application traffic; `DATABASE_URL` and `DIRECT_URL` are for database tooling. Use the appropriate pooler for any pooled client, and avoid adding raw connections to web replicas. Confirm supported extensions before migration. The user's Free plan does not itself prove a tested backup or staging environment.

## 6. Database migration deployment

Review `backend/supabase/migrations/` in timestamp order, including `security definer` search paths, grants, RLS, constraints, indexes and cron jobs. Compare hosted migration history before pushing. On the intended project only:

```sh
pnpm --dir backend dlx supabase@3.4.0 login
pnpm --dir backend dlx supabase@3.4.0 link --project-ref "$SUPABASE_PROJECT_REF"
pnpm --dir backend dlx supabase@3.4.0 migration list --remote
pnpm --dir backend dlx supabase@3.4.0 db push --remote
pnpm --dir backend dlx supabase@3.4.0 migration list --remote
```

The manual GitHub workflow `.github/workflows/deploy-supabase.yml` also pushes migrations using protected environment secrets; run it only after local and staging checks. Never repair production by editing tables directly. The prior security audit flags `20261209190000_restrict-profile-update-grants.sql` as unverified; prove it with the SQL tests before release.

## 7. Storage setup

Verify `product-images` and storage policies from migrations. Public reads must be limited to intended assets; uploads require the current authorized path. Copy production images into the production bucket. **Existing catalog/banner migrations contain image URLs for a specific Supabase project.** Migrate those data URLs with a reviewed data migration after copying assets, or production will depend on the old project. Never store uploads on Railway disk.

## 8. Edge Function deployment

Deploy `dispatch-outbox` to the same Supabase project after the DB migrations:

```sh
pnpm --dir backend dlx supabase@3.4.0 functions deploy dispatch-outbox
```

Configure `APP_ORIGIN=https://vekara.in` and `DISPATCH_SECRET` as Supabase Function secrets; set Railway `CRON_SECRET` to the same dispatch secret because the delivery route expects it. The function reads Supabase URL/service key from its environment. The migration `20261202124527_notifications_outbox_dispatcher.sql` schedules the function through pg_cron and requires Vault secrets `vekara_project_url` and `vekara_dispatch_secret`; provision those exactly as the migration comments require. Verify atomic claim, retry/backoff and one-minute schedule in staging. Do not send notifications from order transactions.

## 9. Railway project creation

Create separate staging and production Railway environments. Connect the restored GitHub repository. Protect `main` with required `Security and quality` checks; configure Railway deployment from `main` only after those checks pass. Do not reuse staging credentials or Redis.

## 10. Railway Redis setup

Provision Railway Redis in the production environment. Reference its private `REDIS_URL` in `vekara-web`; do not create a public Redis domain. Use a separate instance or namespace for staging. The cache handler has bounded key TTL and tolerates short Redis failures with a process-local fallback; state-changing correctness remains in PostgreSQL. Test restart and Redis outage behavior before scale-out.

## 11. Next.js web service deployment

Create `vekara-web` from this repository using `frontend/Dockerfile` with `frontend/` as the build context. It builds standalone output and runs `node server.js` as a non-root user. Set `PORT=3000` (or Railway's chosen port; the standalone server reads `process.env.PORT`), health path `/api/health/live`, and a production restart policy. The runtime image includes `.next/standalone`, `.next/static`, `public`, the cache handler, and the cron command. No Nginx or Cloudflare Worker runtime is needed. Deploy first to staging. Check `/api/health/live` and then `/api/health` through Cloudflare; the latter tests database without returning credentials.

## 12. Environment variables

Copy names and comments from [`.env.production.example`](../frontend/.env.production.example) into Railway variables. Supply secrets in Railway, never in Git. `NEXT_PUBLIC_*` values are embedded during `next build`: configure these before building each environment, then rebuild on change. The Dockerfile declares only safe public values as `ARG`, as Railway requires for build-time variables, and fails if the app URL or Supabase browser configuration is missing. `SUPABASE_URL`, server key, auth secret, Cashfree, Adaption, SendGrid/SMTP, Twilio, Google, Redis, Sentry, and cron values are server-side only. Set `NODE_ENV=production`, `NEXT_PUBLIC_APP_URL=https://vekara.in`, `TRUSTED_PROXY_HEADERS=true`, and a random 32+ character `CLOUDFLARE_ORIGIN_SECRET`. The origin secret must match Cloudflare's header rule. Run `pnpm --dir frontend verify:production` in a secret-bearing release environment before deploy. Never print the environment file or secrets in CI logs.

## 13. Payment reconciliation cron

Create a second Railway service from the same Dockerfile/image named `payment-reconciliation`. Give it the same safe public build variables needed by the Docker build check. Configure the start command `node scripts/reconcile-payments.mjs`, cron schedule `*/10 * * * *` (UTC), no public domain, `CRON_SECRET`, `CLOUDFLARE_ORIGIN_SECRET`, and `RECONCILE_TARGET_URL=http://vekara-web.railway.internal:3000` if the web service listens on 3000. Use the actual private address/port from Railway. The process calls the existing authenticated route, logs JSON counts, exits nonzero on errors, and has a 120-second request timeout. Railway skips a scheduled run if the previous run is still active. The DB payment transition is idempotent; verify duplicate webhook/reconciliation tests before release. Do not also configure Vercel cron.

## 14. Cloudflare DNS setup

Add the Railway custom domain for `vekara.in`, then create the Railway-required proxied DNS record in Cloudflare. Redirect `www.vekara.in` to the canonical apex with a permanent redirect. Keep the same-origin `/api/*` path. Confirm the custom domain certificate is active before changing traffic.

## 15. Cloudflare SSL

Use Full (strict), enable HTTP to HTTPS redirect, and verify the Railway origin certificate before enabling HSTS preload. Do not use Flexible SSL. Verify secure, HttpOnly, SameSite cookies and login/email verification flows on HTTPS.

## 16. Cloudflare cache rules

Create a Cache Rule that **bypasses** `/api/*` and all authenticated/dynamic paths (`/admin*`, `/account*`, `/checkout*`, `/orders*`, cart and login). Do not use a global Cache Everything rule. Let Next.js control cache headers. Cache immutable `/_next/static/*` only; validate image and font policies separately. Confirm `/api/chat` streams without buffering, and webhook/health responses are not cached.

## 17. Cloudflare WAF and origin trust

Create a Request Header Transform Rule for `vekara.in` that **overwrites** `x-vekara-origin-secret` with the Railway secret on every origin request. The app rejects dynamic direct-to-Railway requests without it; `/api/health/live` and static assets are exceptions. Rotate both ends together. Challenge or rate limit login, OTP and chat; exempt signed Cashfree/Twilio callbacks from interactive challenges while retaining provider signature validation and application rate controls. Test a direct Railway dynamic request returns 403 and the proxied request succeeds. Real-client IP extraction accepts `CF-Connecting-IP`, then `X-Real-IP`, then `X-Forwarded-For` only with the matching edge secret.

## 18. Cashfree production configuration

Complete sandbox checkout, signed webhook duplicate, order amount/currency, failed payment, refund, and reconciliation tests. Then set `CASHFREE_BASE_URL=https://api.cashfree.com/pg` and production credentials server-side. Preserve integer paise in application logic. Never infer payment success from the browser. Check provider and database IDs before marking paid.

## 19. Cashfree webhook configuration

Register `https://vekara.in/api/webhooks/cashfree` in Cashfree, using the exact matching webhook signing secret. Keep raw body, timestamp window, HMAC signature and idempotent database processing. Allow the endpoint through Cloudflare challenges and test live delivery in a controlled low-value transaction after approval.

## 20. SendGrid/email configuration

Verify sender domain, SPF/DKIM/DMARC and delivery. The mailer uses SendGrid first and falls back to SMTP when SendGrid fails and SMTP is configured. Test both paths with staging mailboxes; provider ambiguity can produce a duplicate email, so keep notification delivery idempotent at the outbox. Notification failures must not roll back a paid order. Store Gmail app password only in Railway secrets.

## 21. Twilio configuration

Configure Verify service, WhatsApp sender, auth token, and exact public status callback URL. Test signature validation and status delivery. Confirm opt-out/STOP handling with the provider before launch; prior audit lists inbound STOP as open.

## 22. Google APIs configuration

Use `GOOGLE_SERVICE_ACCOUNT_JSON` as one-line JSON, not separate private-key environment variables; JSON parsing preserves embedded newlines. Scope Sheets access and set `GOOGLE_SHEET_ID`. Configure Places key and place ID separately. Test spreadsheet writes using non-sensitive staging data.

## 23. AI provider configuration

Set Adaption API key, base URL and model on the server. `/api/chat` is the only browser entry and returns guarded SSE with `no-store`. Test timeout, 429/5xx, disconnect, budget, and output guards through Cloudflare; never cache or log prompts containing PII.

## 24. Sentry setup

Set server DSN, optional public browser DSN, environment names, and the same immutable release ID in `SENTRY_RELEASE` and `NEXT_PUBLIC_SENTRY_RELEASE` (the latter at build time). `instrumentation.ts` initializes server/edge capture and `instrumentation-client.ts` initializes browser capture. `beforeSend` strips request/user/breadcrumb/extra/context/tag data and exception messages/locals. Configure project alerts for 5xx, cron failures, payment mismatch, and outbox backlog; test with synthetic non-PII errors. Source map upload is not configured; if needed, add a token in CI only and review artifact privacy.

## 25. Production testing

Run read-only smoke requests for liveness, database health, home/catalog, and redirects. Run staging Playwright, sandbox payment/refund, Realtime, Redis outage, SSE, email, WhatsApp, and Sentry tests. Check Cloudflare `CF-Cache-Status` on dynamic routes, response headers, cookie attributes and direct origin denial. Do not claim production readiness while the security audit's critical admin MFA and staging DB verification findings remain open.

## 26. Rollback procedure

Use Railway's previously healthy deployment for application rollback. Keep old and new builds' static assets available during the transition where possible. Preserve the same session secret. Stop cron temporarily if a payment-processing defect is suspected; never delete payment history. Verify health and provider callbacks after rollback.

## 27. Database rollback strategy

Prefer forward-fix migrations. Use expand → migrate → contract for destructive changes. Do not reverse a migration that may have processed real orders or payments without a data recovery plan. Take a verified backup before risky migrations and rehearse restoration into a separate project.

## 28. Incident troubleshooting

Check Railway logs for request/cron failure counts, Supabase health and migration history, Cashfree webhook attempts, outbox backlog, Redis connectivity, and Sentry event spikes. Logs must use IDs/counts, not secrets, email, phone, authorization headers, or raw provider payloads. Escalate payment mismatches before retrying.

## 29. Secret rotation

Rotate Railway and Supabase credentials in an ordered window, redeploy, then revoke old values. Rotate the Cloudflare origin header and Railway secret together; brief dual-secret support would require a reviewed code change. Rotate Cashfree webhook keys with provider coordination. Audit logs and history for exposure before reusing any key.

## 30. Scaling

Scale web replicas only after shared Redis cache and build/version-skew tests. Cookie sessions and DB rate limits are shared; no sticky session should be needed. Monitor Supabase connection and API limits, Railway memory/CPU, SSE connection counts, Redis latency, and payment cron duration. Keep the cron as one scheduled service, not a continuously running worker.

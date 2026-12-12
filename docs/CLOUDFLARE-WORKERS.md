# Cloudflare Workers Free deployment assessment

## Target

- Cloudflare Workers serves the storefront and Next.js route handlers.
- Supabase provides PostgreSQL, Storage, Realtime, RPCs, and the existing `dispatch-outbox` Edge Function.
- All services must stay on free plans.

## Current status (11 December 2026)

This repository has an experimental [vinext](https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/) build configuration in `frontend/`. Before the folder split, `pnpm build:vinext`, `pnpm typecheck`, and `pnpm test:unit` passed (181 tests). Local workerd preview returned HTTP 200 for the health route, storefront, and login page. With a temporary local session secret, `/admin` returned the expected 307 login redirect. This is **not a production-ready Workers deployment**: no hosted Worker, payment flow, email flow, or authenticated session has been verified.

The original Next.js deployment runbook in [DEPLOYMENT.md](DEPLOYMENT.md) remains the tested direction until the Workers path passes the gates below. Its command paths predate the frontend/backend split.

## Free plan blockers and required changes

1. **Authentication CPU:** Customer password hashing and verification currently use Node `scrypt` in `frontend/lib/auth/password.ts`. A local benchmark took about 46–79 ms of CPU per hash. [Workers Free permits 10 ms of CPU per request](https://developers.cloudflare.com/workers/platform/limits/). This benchmark is indicative, not a Cloudflare runtime measurement. Move password work to a separately tested free Supabase backend flow or replace custom authentication with a migration to Supabase Auth, then test existing user sign-in and reset flows. Do not weaken password hashing to fit the limit.
2. **Runtime compatibility:** Verify the Worker starts and responds in workerd, then exercise every route group. The compatibility scan covered framework imports but did not prove Cashfree, Twilio, mail, Google APIs, Sentry, image processing, or cron behavior. A successful bundle alone is insufficient.
3. **Proxy and configuration:** `proxy.ts` skips its Railway origin-secret check only when `VEKARA_DEPLOYMENT_TARGET=cloudflare-workers`; the Worker config supplies that value. `AUTH_SESSION_SECRET` is declared as a Worker secret binding. Test authenticated routes and ensure the Railway deployment still requires `CLOUDFLARE_ORIGIN_SECRET`. Set `NEXT_PUBLIC_APP_URL` to the staging/production HTTPS origin before a hosted test; the local preview used the default `localhost:3000` redirect base.
4. **Background jobs:** Keep the outbox dispatcher in Supabase Edge Functions. Move the Railway payment reconciliation cron to a free scheduler with equivalent idempotency and alerting, and test it before payments go live.
5. **Cache:** The Railway Redis cache handler uses private TCP networking. Remove it from the Workers path or replace it with a suitable free Cloudflare cache after correctness and limit tests. Do not point Workers at a private Railway Redis address.
6. **Security release gates:** Close the findings in [the security audit](security/audit-report.md), especially admin MFA, transactional outbox use, database migration validation, and provider sandbox checks. Keep live payment credentials disabled until these pass.

## Local validation commands

```powershell
cd frontend
pnpm install --frozen-lockfile
pnpm exec next typegen
pnpm typecheck
pnpm test:unit
pnpm build:vinext
pnpm start:vinext
```

In a second PowerShell window, probe `http://localhost:4173/api/health/live` and the storefront. Do not configure live provider credentials for local compatibility tests.

For protected route tests, put a temporary local value for `AUTH_SESSION_SECRET` in an ignored `frontend/.dev.vars` file **before building**. Remove that file after the test. Set real Worker secrets through Cloudflare's secret manager, never in `frontend/cloudflare.config.ts` or Git.

## Deployment order after the blockers are resolved

1. Finish local Workers runtime, authentication, route, and payment sandbox tests.
2. Validate all database migrations and RLS policies against a separate Supabase staging project. Use the linked project reference deliberately; never reset a hosted database.
3. Deploy the outbox Edge Function and configure its secrets in Supabase. Validate retries and delivery in staging.
4. Add Worker environment variables and secrets in Cloudflare, without putting their values in Git. Use a staging Worker and staging Supabase project first.
5. Test the staging domain, login, account, checkout, payment webhooks, admin access, outbox delivery, and reconciliation. Check actual request CPU time and Worker size against Free limits.
6. Only after all release gates pass, review and merge the deployment PR, apply production migrations, and deploy the production Worker. Keep a rollback version and a database backup plan.

The repository is public. Do not put secrets, private customer data, or payment credentials in any committed file.

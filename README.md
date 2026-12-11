# Vekara

Production foundation for an Indian men's multibrand showroom. All prices are integer paise and checkout totals are server-calculated. The existing deployment runbook targets Cloudflare → Railway Docker → Next.js, with Supabase and Railway Redis. A Cloudflare Workers Free migration is being assessed in [the Workers deployment assessment](docs/CLOUDFLARE-WORKERS.md); it has not passed runtime or security release gates.

## What to do next — in order

**Current status:** the application is not approved for live payments. The local standalone build and 181 unit tests passed, but admin MFA, database/provider checks, and a Docker image test remain open. Use staging credentials through step 11. Do not place real credentials in this file, Git, or chat.

### 1. Recover the original Git repository

If your source folder has no `.git` directory, recover or clone the intended repository, then move the reviewed changes into that checkout. Do not create a new unrelated history with `git init`. Check that the target repository is private before pushing application source. Open a feature branch and PR; require the `Security and quality` GitHub check before merging to `main`.

**Done when:** `git status` works and the PR shows the deployment changes for review.

### 2. Start Docker Desktop and rerun local checks

On this Windows machine, start Docker Desktop, wait for its Linux engine, and run these commands from the repository root in PowerShell:

```powershell
docker info
pnpm install --frozen-lockfile
pnpm lint
pnpm typecheck
pnpm test:unit
pnpm build
pnpm db:start
pnpm db:reset
pnpm test:integration
```

`pnpm db:reset` erases the **local** Supabase test database. Never add `--remote` to a reset command for a hosted project. Stop the local stack with `pnpm dlx supabase@3.4.0 stop` when finished.

**Done when:** all checks pass and the local SQL/RLS tests are green.

### 3. Close the security release blockers

Have the application changes reviewed and tested for: real admin MFA and session limits; notification provider sends still occurring in order/payment request paths; the unverified profile-grant migration; and full Git history secret scanning. See [security findings](docs/security/audit-report.md) and [launch checklist](docs/PRODUCTION_CHECKLIST.md). Keep live Cashfree credentials disabled until these are resolved.

**Done when:** the critical/high findings are closed with tests, and the checklist records evidence.

### 4. Prepare a separate Supabase staging project

Keep staging separate from the eventual production project. Check which project you are linking before every remote command. After a backup and migration review, apply migrations to **staging**:

```powershell
pnpm dlx supabase@3.4.0 login
pnpm dlx supabase@3.4.0 link --project-ref YOUR_STAGING_PROJECT_REF
pnpm dlx supabase@3.4.0 migration list --remote
pnpm dlx supabase@3.4.0 db push --remote
pnpm dlx supabase@3.4.0 migration list --remote
```

These commands target a hosted database after `link`. Never use `db reset --remote` on production. Confirm RLS, storage policies, RPC grants, Realtime, and the `product-images` bucket. If hosted database TLS still reports `SELF_SIGNED_CERT_IN_CHAIN`, obtain and trust the correct CA; do not disable certificate validation.

**Done when:** local and staging migration histories match and staging security tests pass.

### 5. Move product images to the staging bucket

Copy required images into staging Supabase Storage. Catalog and banner migrations contain URLs for an existing Supabase project, so create a reviewed **data migration** that points staging records to the assets you copied. Repeat with production URLs later. Check product and banner images in the browser.

**Done when:** staging does not depend on another project's image bucket.

### 6. Deploy the notification Edge Function to staging

Deploy `dispatch-outbox` to the linked staging project. Set its `APP_ORIGIN` to the staging HTTPS domain and set `DISPATCH_SECRET` using Supabase's secret manager. Configure the Vault secrets named in the dispatcher migration. The web service's `CRON_SECRET` must match the dispatch secret. Check the one-minute outbox schedule and retry behavior.

```powershell
pnpm dlx supabase@3.4.0 functions deploy dispatch-outbox --project-ref YOUR_STAGING_PROJECT_REF
```

**Done when:** a staging outbox event is claimed once, delivered, and recorded without exposing its payload in logs.

### 7. Create Railway staging services

Create a Railway staging environment with private Redis and a `vekara-web` service connected to the GitHub repository. Use the root `Dockerfile`. Configure variables from [.env.production.example](.env.production.example) with **staging** values and Cashfree sandbox credentials. Set a staging HTTPS `NEXT_PUBLIC_APP_URL` and the public Supabase URL/key **before the Docker build**; Railway supplies these to the declared Docker `ARG`s. Keep server secrets in Railway variables, not build arguments. Set the health path to `/api/health/live` and use the service's `PORT`.

**Done when:** Railway builds the image, starts the web service, and its liveness check passes. The same public build variables are needed by the cron service's image build.

### 8. Put Cloudflare in front of staging

Connect the staging custom domain to Railway and proxy its DNS record through Cloudflare. Use **Full (strict)** TLS. Add a Request Header Transform Rule that overwrites `x-vekara-origin-secret` with the same 32+ character value stored as Railway `CLOUDFLARE_ORIGIN_SECRET`. Bypass Cloudflare cache for `/api/*` and authenticated/dynamic pages; let immutable `/_next/static/*` assets use their normal cache headers. Add conservative login/OTP/chat WAF rules, leaving provider webhooks reachable for signature checks.

**Done when:** the staging domain works, a direct Railway request to a dynamic route returns 403, and `/api/health/live` passes. Enable HSTS only after HTTPS is verified.

### 9. Add the payment reconciliation cron

Create `payment-reconciliation` in Railway from the same repository/Dockerfile. Set its start command to `node scripts/reconcile-payments.mjs`, schedule to `*/10 * * * *` (UTC), and do not expose a public domain. Set `RECONCILE_TARGET_URL` to the private web address, such as `http://vekara-web.railway.internal:3000` when the web service listens on port 3000. Set `CRON_SECRET` and `CLOUDFLARE_ORIGIN_SECRET` to the matching staging values.

**Done when:** a run logs JSON counts, exits, and duplicate runs do not duplicate payment state.

### 10. Configure staging providers and test full flows

Use Cashfree sandbox, SendGrid test sender and Gmail SMTP fallback, Twilio test numbers, scoped Google credentials, Adaption API, and Sentry staging DSNs. Register exact staging webhook/callback URLs. Test checkout success/failure, duplicate signed webhook, refund, email, WhatsApp, Sheets, Realtime, AI chat SSE, and Sentry redaction. Do not send real payments or customer messages during these tests.

**Done when:** the [production checklist](docs/PRODUCTION_CHECKLIST.md) has evidence for each integration.

### 11. Run staging end-to-end and recovery checks

Run Playwright with dedicated staging accounts. Check desktop/mobile login, cart, checkout, order tracking, admin permissions, Redis outage, and rollback. Verify a database backup can be restored into a separate test project. Confirm Cloudflare never caches API or personal pages.

**Done when:** staging smoke, security, provider, and recovery checks pass.

### 12. Promote to production only after the gates pass

Create separate production Supabase, Railway, Redis, Cloudflare, and provider configuration. Apply only reviewed migrations with `--remote` to the confirmed production project. Copy images and apply the production URL data migration. Set production variables in the secret managers, run `pnpm verify:production`, deploy the protected `main` build, then test liveness, dependency health, webhooks, and one controlled low-value order. Record the release and rollback target. Keep the previous Railway deployment available for rollback.

**Done when:** every item in [PRODUCTION_CHECKLIST.md](docs/PRODUCTION_CHECKLIST.md) is checked and the launch owner approves live payments.

Detailed instructions: [deployment runbook](docs/DEPLOYMENT.md) · [production architecture](docs/ARCHITECTURE-PRODUCTION.md). Official references: [Supabase local/hosted workflow](https://supabase.com/docs/guides/local-development/cli-workflows), [Railway Docker build variables](https://docs.railway.com/builds/dockerfiles), [Railway cron jobs](https://docs.railway.com/cron-jobs), [Cloudflare request header rules](https://developers.cloudflare.com/rules/transform/request-header-modification/).

## Run locally

Requirements: Node.js 22.12+, pnpm 11.25+, Docker, and Supabase CLI 3.4+.

1. `pnpm install`
2. Copy `.env.example` to `.env.local`. Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_URL`, and `SUPABASE_SERVICE_ROLE_KEY` from the local Supabase CLI output. Configure provider secrets only for flows that use those providers.
3. `pnpm db:start`
4. In another terminal, run `pnpm db:reset` to apply migrations and sample seed data.
5. `pnpm dev` and open `http://localhost:3000`.

`pnpm db:seed` resets the disposable local database, reapplies migrations, then loads `supabase/seed/seed.sql`. Do not use it against staging or production.

## Test suites

- `pnpm test:unit` runs pure domain and validation tests (pricing, sizing, order transitions, stock reservation, notification retry timing, and phone normalization).
- `pnpm test:db` runs PostgreSQL pgTAP integration/security tests against the local Supabase database. Start/reset it first.
- `pnpm test:e2e` runs Playwright browser flows. Set `VEKARA_E2E_PRODUCT_SLUG` and the Supabase variables to enable data-dependent storefront scenarios. Authenticated checkout and admin cases need dedicated test accounts and provider sandbox setup.
- `pnpm lint`, `pnpm typecheck`, `pnpm audit`, and `pnpm build` run the same quality gates as CI.

The GitHub Actions PR workflow runs lint, typecheck, unit tests, a disposable Supabase migration/reset and pgTAP security suite, dependency audit, and production build. Integrations with Cashfree, Twilio, email, and Google Sheets must use sandbox/test credentials and deterministic mocks or dedicated staging accounts; never point automated tests at production provider credentials.

## Deployment

Follow the numbered steps above. The application runs as a single Next.js Docker service on Railway behind Cloudflare, with Railway Redis and Supabase. The protected GitHub **Deploy Supabase migrations** workflow uses the selected staging or production environment and applies pending migrations with `db push --remote`; review its target and backup before dispatching it. [DEPLOYMENT.md](docs/DEPLOYMENT.md) contains the full runbook.

## Go-live checklist

- [ ] Complete Cashfree sandbox success, failure, refund, and webhook replay tests before switching to production credentials.
- [ ] Twilio WhatsApp sender and each Meta template are approved; verify callback delivery and opt-in enforcement.
- [ ] Verify email sender domain SPF, DKIM, and DMARC.
- [ ] Share the Google Sheet with the service account email as editor and verify one idempotent append.
- [ ] Require admin MFA and verify session timeout and role restrictions.
- [ ] Publish privacy, terms, refund/return, shipping, and contact pages; obtain legal review.
- [ ] Verify Sentry PII scrubbing, uptime checks for `/`, `/api/health`, and provider webhooks, and backup restore on staging.
- [ ] On staging, place a sandbox order through payment, customer/admin notifications, Sheet sync, shipping updates, and refund.
- [ ] Verify cross-account order access is denied, non-admin `/admin` access is denied, and Size Finder works at mobile widths.
- [ ] Only after the staging checklist passes, schedule and monitor a real low-value production order.

Operational recovery procedures are in [docs/runbook.md](docs/runbook.md). Architecture and integration setup are in [docs/architecture.md](docs/architecture.md) and [docs/notifications.md](docs/notifications.md).

# Production launch checklist

## Release gates

- [ ] Critical admin MFA finding B-01 in `docs/security/audit-report.md` is fixed and tested.
- [ ] Staging SQL/RLS/storage/Realtime checks and Cashfree end-to-end tests pass.
- [ ] Git history is restored; secret scan and branch protection pass.
- [ ] `pnpm install --frozen-lockfile`, lint, typecheck, tests, build, database tests, and Docker smoke pass in CI.
- [ ] `pnpm verify:production` passes with production variables without logging values.
- [ ] A reviewed PR is merged to `main`; Railway deployment waits for required GitHub checks.

## Supabase

- [ ] Separate production and staging projects and credentials exist.
- [ ] Migration history is compared before `db push`; all migrations are applied in order.
- [ ] `security definer` search paths, grants, RLS, storage policies, and administrative RPC access are reviewed.
- [ ] `product-images` bucket exists; public reads and authenticated writes match policy.
- [ ] Realtime subscriptions and unsubscribe cleanup are tested with public browser keys.
- [ ] `dispatch-outbox` is deployed with required secrets and a schedule; leasing/retry tests pass.
- [ ] Order/payment request paths no longer perform provider delivery inline after writing outbox events.
- [ ] Backup method, retention, encrypted export, and restore drill are recorded for this project's plan.

## Railway

- [ ] `vekara-web` uses this Dockerfile, `PORT`, `/api/health/live`, and production variables.
- [ ] Redis uses private networking only; web has `REDIS_URL` and distinct staging namespace/instance.
- [ ] `payment-reconciliation` uses the same image, start command `node scripts/reconcile-payments.mjs`, schedule `*/10 * * * *`, no public domain, private `RECONCILE_TARGET_URL`.
- [ ] Cron exits after work and failed runs alert; duplicate runs cannot duplicate payment state.
- [ ] Web has at least one replica and a tested rollback; scale-out is gated by Redis/cache and build-skew checks.
- [ ] Liveness and dependency health return expected status; no credentials appear in logs.

## Edge and providers

- [ ] Cloudflare proxied DNS points `vekara.in` to Railway; `www` redirects to canonical domain.
- [ ] SSL/TLS is Full (strict); HTTPS redirects work before extending HSTS.
- [ ] Cloudflare Request Header Transform Rule overwrites `x-vekara-origin-secret` on all origin requests; direct Railway dynamic request returns 403.
- [ ] Cache bypass for `/api/*` and all dynamic/cookie pages; immutable `/_next/static/*` works.
- [ ] WAF/bot/rate rules protect login, OTP, checkout, chat; Cashfree/Twilio callbacks pass through to signature validation.
- [ ] Cashfree sandbox checkout, signed duplicate webhook, amount mismatch, failure, refund, and reconciliation pass.
- [ ] Cashfree production credentials, webhook URL, and callback domains are configured only after sandbox sign-off.
- [ ] SendGrid sender/domain and Gmail fallback are tested via outbox; SPF, DKIM, DMARC checked.
- [ ] Twilio Verify/WhatsApp/status callback and opt-out handling are tested.
- [ ] Google service account and Places access are scoped; Sheets writes tested with safe sample data.
- [ ] AI SSE, provider timeout/429/5xx, quotas, guards, and disconnect behavior pass through Cloudflare.
- [ ] Sentry receives a scrubbed server and browser error; alerts, retention, environment and release naming are verified.

## Go live and recovery

- [ ] Playwright smoke covers desktop/mobile login, cart, checkout, order tracking, and admin permissions.
- [ ] Production read-only smoke passes with live origin and Cloudflare; no real charge in synthetic tests.
- [ ] Incident contacts, secrets rotation, database forward-fix, and Railway rollback are rehearsed.
- [ ] Monitoring covers 5xx, reconciliation failures, outbox backlog, payment mismatch, and Redis errors.
- [ ] Launch owner records timestamp, release, database migration head, provider mode, and rollback target.

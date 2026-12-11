# Vekara security audit — partial, 2026-12-10

## Deployment update — 2026-12-11

The Railway/Cloudflare preparation added an origin-secret check for dynamic requests, guarded real-client IP extraction, a one-shot payment reconciliation command, and Sentry event redaction. SendGrid is now primary with SMTP fallback. The final standalone Webpack build, 181 unit tests, typecheck and lint passed locally; lint retained three navigation warnings. Docker image and database tests could not run because the Docker daemon was unavailable. A local standalone HTTP smoke test also timed out despite the server reporting ready, so runtime routing remains unverified in this environment. The critical admin MFA finding, staging SQL/provider verification, and missing Git history remain launch blockers. See `docs/DEPLOYMENT.md` and `docs/PRODUCTION_CHECKLIST.md`.

**M-02 (Medium):** `dispatchOrderStatusEmails` can attempt provider delivery directly from order/payment request paths after the state transaction. The outbox claim reduces duplicate sends, but this violates the repository's worker-only delivery rule and adds provider latency to requests. Move delivery fully to the scheduled worker after proving `order_placed`/`order_confirmed` supersession and failure retry behavior in staging.

**Not ready for live payments.** Source fixes have passing unit tests, but admin MFA, staging database verification, history scanning and deployment checks remain open. No remote exploit or customer-record access was attempted.

## Immediate critical findings

- **E-01 (Critical): Synthetic payment success.** `lib/checkout/test-payment.ts:24` enabled synthetic checkout when production keys were absent, sandbox configured, or origin began with localhost. `modules/checkout/services/test-checkout.service.ts:239` could submit success without provider verification. Offline predicate reproduction. Fixed locally by disabling synthetic mode; `security-critical.test.ts` and `test-payment.test.ts` pass. Sandbox testing must use Cashfree's verified flow.
- **B-02 (Critical): Wildcard email account confusion.** `modules/users/repositories/custom-auth.repository.ts:39` interpreted `%`/`_` in email identity. A uniquely matching victim profile could be bound to a challenge sent to the supplied address. Mocked fixture reproduction. Fixed locally by escaping LIKE metacharacters; `security-critical.test.ts` passes.
- **A-01 (Critical): Guest order data without possession proof.** `modules/orders/services/orders.service.ts:26` accepted sequential order number plus known email/phone. Fixture reproduction without a session. Fixed locally by requiring an owner session or signed email proof; `security-critical.test.ts` passes.

## Other fixed local findings

| ID | Severity | Pre-fix source and reproduction | Fix and regression test |
|---|---|---|---|
| E-02 | High | `app/api/webhooks/cashfree/route.ts`: signed stale/future or USD event accepted | Five-minute window, INR requirement, timing-safe HMAC over exact raw body; `security-webhook.test.ts` |
| B-03 | High | `modules/users/repositories/custom-auth.repository.ts`: zero-row token consumption ignored | Require returned consumed row; `security-inputs.test.ts` |
| D-01 | Medium | `modules/orders/services/orders.service.ts`: forged cursor reached PostgREST `.or()` | Timestamp/UUID validation; `security-inputs.test.ts` |
| D-02 | Medium | `modules/notifications/services/index.tsx`: `=HYPERLINK(...)` submitted as Sheets formula | Prefix formula-leading cells; `security-sheet.test.ts` |
| D-03 | Medium | `app/login/page.tsx`: encoded/backslash redirects accepted | Relative-path validator; `security-serialization.test.ts` |
| C-01 | Low | `lib/validation/index.ts`: checkout silently stripped client price/status fields | Strict schema; `security-inputs.test.ts` |
| I-01 | Medium | `lib/api/index.ts`: missing all envelope keys and no-store/Retry-After | Updated helpers; `security-inputs.test.ts` |
| G-01 | High | `modules/chat/service.ts`: supplied prompt-injection requests reached model | Local refusal with no message preview logging; `chat-routes.test.ts` |
| A-02 | High | `public.profiles` grants need safe-column restriction | New migration and `security-controls.test.sql`; **SQL test not run** |

Fix commit IDs are unavailable because the supplied folder has no `.git` directory. Every status above is **Fixed locally**, except A-02, which remains unverified until the migration and SQL test run.

## Needs owner action and open findings

| ID | Severity | Evidence / action | Owner |
|---|---|---|---|
| B-01 | Critical | Custom admin auth has no TOTP/AAL2 gate: `app/(admin)/actions.ts` `beginAdminTotpSetup` throws `MFA_NOT_REQUIRED`; `requireAdminContext()` checks role and 12-hour age only. Implement MFA and 30-minute inactivity/eight-hour maximum before live use. | Owner + developer |
| A-03 | High | Staging RLS, policies, functions, storage, Realtime and cron unverified. TLS chain failed with `SELF_SIGNED_CERT_IN_CHAIN`; local Docker daemon stopped. Supply trusted CA or start local database. | Owner |
| J-01 | High | No Git history in supplied folder. Restore checkout, run full-history gitleaks, and rotate any exposed key. | Owner |
| E-03 | High | Cashfree sandbox end-to-end, amount mismatch, refund and provider settings require credentials and staging database. Confirm signature method and PCI scope with Cashfree. | Owner |
| I-02 | Medium | CSP contains `unsafe-inline`; production headers and client bundle not yet verified. | Developer |
| H-01 | Medium | Bot challenge, enumeration timing and full route 429 matrix unverified. | Developer |
| K-01 | Medium | Sentry redaction, alert delivery, retention and privacy checks unverified. | Owner + developer |
| L-01 | Medium | Backups/restore, on-call, provider MFA, DMARC, privacy/retention and breach duties require confirmation. | Owner |

## Phase A–L status

| Phase | Pass (source/unit only unless stated) | Fail or unverified | Not applicable |
|---|---|---|---|
| A Database | RLS migrations and SQL tests exist | A-02 migration not run; staging advisor/lint and all policy, Realtime, bucket and cron checks unverified | — |
| B Auth | Signed cookies and password minimum | B-01 open; B-02/B-03 fixed locally; enumeration, leaked passwords, OTP expiry/cooldown pending | — |
| C Authorization | Several customer repositories filter user ID | Full IDOR/admin matrix pending; C-01 fixed | — |
| D Input | Upload re-encoding exists; helper tests pass | D-01/02/03 fixed; full XSS/SSRF/upload/prototype review pending | — |
| E Payments | Cashfree signature matches [provider documentation](https://www.cashfree.com/docs/payments/online/webhooks/signature-verification) | E-01/02 fixed; sandbox/refund tests pending | — |
| F Messaging | Twilio status signature code exists | Inbound STOP absent; DNS, Google and preference checks pending | Python sidecar absent |
| G Chat | Six supplied prompts refused in unit route test | Staging model and budget tests pending | — |
| H Abuse | Some database limits exist | Challenge and full 429 checks pending | — |
| I Web | Production build passed; 53 client assets contained no configured server-only values or public source maps | CSP still uses `unsafe-inline`; local production server header requests timed out, so HTTP headers remain unverified | — |
| J Supply chain | `pnpm audit --prod --audit-level high` found no known vulnerabilities on 2026-12-09 | History, Semgrep/CodeQL/ZAP, branch protection pending | — |
| K Monitoring | Outbox/redaction code exists | Sentry, alert and retention tests pending | — |
| L Incident | Runbook drafted | Contacts, drills, backups, legal review pending | — |

## Executive summary

Local unit suite: 176 passed; lint (three existing warnings), typecheck and production build passed. Bundle scan checked 53 client assets. Critical: 4 (3 fixed locally, 1 open); High: 7 (3 fixed locally, 1 unverified, 3 open); Medium: 8 (4 fixed locally, 4 open); Low: 1 fixed locally. The leading remaining risks are admin without MFA, unverified database controls and absent Git history. **Do not enable live payments.**

## Execution limitations

- No `.git` directory: full-history scan, commit attribution and per-finding commits unavailable.
- Security scan plugin startup failed: Python unavailable. Manual source review continues; no managed scan claimed.
- Owner identified staging Supabase and local database credentials were present. Read-only schema inspection failed certificate-chain validation (`SELF_SIGNED_CERT_IN_CHAIN`); no TLS bypass was used. The Docker daemon was stopped. Provider sandbox credentials and cloud configuration remain unverified.
- Inventory was saved before regression tests. No production, third-party scan or destructive database operation was run.
- Local production server started, but HEAD requests to `/`, `/admin`, `/checkout` and `/api/health/live` did not finish; the header check is unverified. The build itself passed.

## Files changed or added in this workspace

Changed: `app/(store)/contact/page.tsx`, `app/(store)/products/[slug]/page.tsx`, `app/api/chat/route.ts`, `app/api/orders/track/route.ts`, `app/api/webhooks/cashfree/route.ts`, `app/login/page.tsx`, `lib/api/index.ts`, `lib/checkout/test-payment.ts`, `lib/validation/index.ts`, `modules/catalog/repositories/catalog.repository.ts`, `modules/chat/guard.ts`, `modules/chat/service.ts`, `modules/notifications/services/index.tsx`, `modules/orders/repositories/orders.repository.ts`, `modules/orders/services/orders.service.ts`, `modules/users/repositories/custom-auth.repository.ts`, `tests/unit/chat-routes.test.ts`, `tests/unit/health-live.test.ts`, `tests/unit/test-payment.test.ts`, `.github/dependabot.yml`, `.github/workflows/security.yml`, `SECURITY.md`.

Added: `.github/workflows/codeql.yml`, `.github/workflows/staging-zap.yml`, `docs/security/inventory.md`, `docs/security/threat-model.md`, `docs/security/audit-report.md`, `docs/security/incident-response.md`, `lib/security/cursor.ts`, `lib/security/serialization.ts`, `scripts/security-inventory.mjs`, `scripts/security-staging-check.mjs`, `scripts/security-client-bundle.mjs`, `supabase/migrations/20261209190000_restrict-profile-update-grants.sql`, `supabase/tests/security-controls.test.sql`, `tests/unit/security-critical.test.ts`, `tests/unit/security-webhook.test.ts`, `tests/unit/security-inputs.test.ts`, `tests/unit/security-sheet.test.ts`, `tests/unit/security-serialization.test.ts`.

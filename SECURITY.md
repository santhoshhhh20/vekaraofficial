# Security and privacy operations

## Release gate and audit status

See [the partial audit](docs/security/audit-report.md), [entry-point inventory](docs/security/inventory.md), [threat model](docs/security/threat-model.md), and [incident plan](docs/security/incident-response.md). Do not enable live payments while Critical or High findings remain open. Every database change is a new migration and must pass disposable-database tests before deployment.

The checkout is designed to use Cashfree's hosted/SDK payment flow; this source must not collect card numbers, CVV, bank credentials or UPI PIN. The applicable PCI DSS SAQ and precise scope **must be confirmed with Cashfree or the acquiring bank** for the deployed integration. Cashfree's [webhook documentation](https://www.cashfree.com/docs/payments/online/webhooks/signature-verification) specifies HMAC-SHA256 over timestamp plus exact raw body.

Control checklist: [ ] admin TOTP/AAL2 and short sessions; [ ] staging Security Advisor and `db lint`; [ ] RLS/grant/function, Realtime and cross-user tests; [ ] signed Cashfree/Twilio sandbox tests; [ ] strict CSP and production headers; [ ] full Git-history secret scan; [ ] dependency/static/dynamic CI scans; [ ] clean production bundle; [ ] backup restore and incident drill; [ ] owner legal/privacy review.

Rotation order: prepare replacements in the secret manager, rotate Supabase service/database access and session signing, then Cashfree, Twilio, email, Google, Adaption, cron/Redis and Sentry credentials. Verify each consumer and callback before revoking the old key where overlapping keys are supported; see the incident plan for containment.

This checklist describes technical controls in this repository. It is not a certification of compliance. Have Indian privacy counsel review the deployed product, notices, consent, retention schedule, processor contracts, and incident process against the DPDP Act and Rules as they apply on the deployment date. The Act and 2025 Rules have phased commencement provisions; track the current Gazette notices and implementation dates.

## Before production

- [ ] Configure Supabase Auth session/access-token lifetime and allowed redirect URLs; use HTTPS only.
- [ ] Deploy behind Vercel or another trusted proxy that sets `x-real-ip`; do not trust client-supplied forwarding headers for abuse limits.
- [ ] Implement and require verified TOTP for every admin. The current custom admin authentication does **not** enforce AAL2; do not treat role checks as MFA.
- [ ] Register the exact Twilio status callback URL in `TWILIO_STATUS_CALLBACK_URL`; enable a five-minute Verify token validity on the Twilio Verify service. The app caps each code at five checks and enforces a 60-second resend delay.
- [ ] Configure Cashfree webhook signing with the webhook secret (or the Cashfree app secret), HTTPS, and the `/api/webhooks/cashfree` endpoint.
- [ ] Keep all server credentials in the deployment secret manager. Rotate secrets after staff changes, suspected exposure, or incident response.
- [ ] Restrict production Supabase network access, enable backups/PITR, test restore, and run Supabase database advisors after migration changes.
- [ ] Review CSP external hosts against the Cashfree checkout deployment. Do not add broad wildcard sources without a documented need.
- [ ] Set support contact and grievance handling, data-principal request workflows, clear purpose notices, and withdrawal paths for optional communications.
- [ ] Set and document retention/deletion periods for orders, invoices, audit trails, provider callbacks, and backups. Account deletion anonymizes order snapshots while retaining transaction records; counsel should confirm that retention approach.
- [ ] Execute processor agreements and review access, transfer, deletion, and breach-notification controls for Supabase, Vercel, Cashfree, Twilio, SendGrid, and Google.
- [ ] Test account export/deletion, admin MFA recovery, rate limits, webhook replay behavior, and the RLS suite against a disposable Supabase project.
- [ ] Review security advisories in Dependabot and resolve high/critical production dependency findings before release.

## Data handling rules

- Never store card numbers, CVV, or payment credentials. Cashfree hosts the payment flow.
- Do not log OTPs, raw webhook bodies, complete phone numbers, or complete email addresses. Webhook payload retention masks contact fields; audit diffs redact them.
- Keep service-role keys and provider secrets server-only. Never prefix them with `NEXT_PUBLIC_` or include them in client bundles.
- Use the account export endpoint only for the authenticated account owner. Deletion requires an explicit confirmation and recent authentication.
- Customer-facing database queries must use the authenticated Supabase client and RLS. Service-role access is limited to server repositories and verified background work.

## Secrets to rotate

- `SUPABASE_SERVICE_ROLE_KEY` and Supabase signing/secret keys if exposed.
- `CASHFREE_APP_ID`, `CASHFREE_SECRET_KEY`, and `CASHFREE_WEBHOOK_SECRET`.
- `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and `TWILIO_VERIFY_SERVICE_SID` if provider credentials or callbacks are compromised.
- `SENDGRID_API_KEY`, Google service-account credentials, and `CRON_SECRET`.
- Sentry DSNs if project access or event ingestion controls are compromised.

## Controls implemented here

- RLS ownership tests: `supabase/tests/rls-ownership.test.sql`.
- Signed Cashfree and Twilio webhooks with timestamp validation where the provider sends a timestamp and database idempotency receipts.
- Role and 12-hour admin-session checks in app code; database AAL2 policy exists but custom sessions do not supply AAL2. This is an open Critical finding.
- Same-origin checks on cookie-authenticated mutations, HttpOnly/Secure/SameSite cookies, security headers, atomic rate limits, and image validation/re-encoding.
- Account export and deletion endpoints.

## References

- [Digital Personal Data Protection Act, 2023 (MeitY Gazette)](https://www.meity.gov.in/static/uploads/2024/06/2bf1f0e9f04e6fb4f8fef35e82c42aa5.pdf)
- [Digital Personal Data Protection Rules, 2025 (MeitY)](https://www.meity.gov.in/documents/act-and-policies/digital-personal-data-protection-rules-2025-gDOxUjMtQWa?pageTitle=Digital-Personal-Data-Protection-Rules-2025686cadad39.pdf)

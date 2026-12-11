# Incident response

Owner action: name an on-call primary, backup, provider account owners and legal contact, with secure contact details kept outside this repository.

1. Record detection time, affected deployment and redacted evidence. Preserve logs and snapshots without copying credentials or customer records into tickets.
2. Contain the affected feature. `CHAT_ENABLED=false` disables chat. Checkout has no verified single-switch kill control: disable it at the deployment or Cashfree control plane until one is implemented and tested. Freeze admin access at the deployment edge and revoke `auth_sessions`.
3. Force logout by revoking all application sessions and rotating `AUTH_SESSION_SECRET`. Verify denial with a test account. Stop order fulfillment while payment records are reconciled against Cashfree.
4. Restore a backup into isolated staging, compare payments and orders, run migrations and security tests, then reopen. Backup/restore evidence is an owner action.

Rotate compromised credentials in this order, preparing replacements in the deployment secret manager and testing consumers before revoking old values where overlap is supported: Supabase service/database keys, `AUTH_SESSION_SECRET`, Cashfree app/webhook secrets, Twilio auth token, email provider key, Google service account, Adaption key, `CRON_SECRET`, Redis key, then Sentry access/DSN as appropriate. Coordinate callbacks and signatures at both ends. Never write secret values in this runbook.

Indian counsel must determine applicable notification duties and commencement dates. [CERT-In's 2022 directions](https://www.cert-in.org.in/PDF/CERT-In_Directions_70B_28.04.2022.pdf) include reporting specified incidents within six hours and retaining logs for 180 days. [DPDP Rules, 2025](https://www.meity.gov.in/static/uploads/2025/11/53450e6e5dc0bfa85ebd78686cadad39.pdf) have phased commencement and breach-notification provisions. Record counsel's decision, regulator/individual notifications and a post-incident review.

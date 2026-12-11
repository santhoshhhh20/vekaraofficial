# Vekara threat model

Scope: all source entry points in [inventory.md](inventory.md), staging only. Deployment configuration is a separate trust boundary, not inferred from source. Date: 2026-12-09.

## Assets and actors

Protect customer names, phone/email/address, orders, payments, administrator accounts and privileges, service-role keys, Cashfree/Twilio/Adaption credentials, Google service account, prices, inventory and sender reputation. Card numbers, CVV and UPI PIN must remain outside application custody.

Actors: anonymous visitor, customer, guest buyer, administrator, compromised customer, automated bot, payment fraudster, malicious chat user and competitor scraping prices/stock. Account administrators and CI credentials can change the trusted code or data; browser claims cannot.

## Entry points and boundaries

Every route, action, webhook, RPC, bucket and scheduled worker is enumerated in inventory.md. Browser → Vercel: hostile JSON, cookies, URLs, file bytes, headers and action arguments. Vercel → Supabase: current custom sessions use privileged repositories, so RLS does not compensate for missing ownership checks. Public catalog reads use the public key. Vercel → Cashfree → webhook: only signed raw payloads or authenticated status responses may authorize payment. Vercel → Twilio → callback: verify against configured public callback URL. Vercel → Google/Adaption/email: customer-controlled text must not become formulas, headers, instructions or recipients. CI → deployment: secrets, permissions, branch protection and environment reviewers. No Python sidecar implementation identified.

## Ranked business risks

| Priority | Risk | Consequence / audit focus |
|---|---|---|
| 1 | Synthetic/unverified payment success | Free orders and depleted stock; E-01 |
| 2 | Wildcard email identity confusion | Customer/admin takeover; B-02 |
| 3 | Unauthenticated guest order lookup | Purchase/payment disclosure; A-01 |
| 4 | Secret exposure and compromised CI | Full database/provider takeover; scan history and bundles |
| 5 | Admin authentication without MFA | Stolen password grants privileged service-role operations; B-01 |
| 6 | Service-role ownership omissions | Cross-customer access despite RLS; exercise all customer endpoints |
| 7 | Replay, amount/currency/order mismatch | Incorrect fulfillment/refunds; E-02 |
| 8 | Untrusted cursor/filter and rendered data | Filter injection, XSS, spreadsheet formula execution; D-01/D-02 |
| 9 | OTP/chat/email abuse | Account compromise, provider bill and sender reputation |
| 10 | Missing incident and recovery evidence | Prolonged outage, breach reporting failure and data loss |

## Security objectives

Fail closed on identity, ownership and payment verification. Keep amounts integer paise. State change and business event must commit together. Treat model output as untrusted text; do not give it privileged tools. Bound requests and provider calls. Record only redacted diagnostic data. Preserve source/deployed differences and test limitations in the audit report; no unexecuted check is a Pass.

# Operations runbook

Use the staging environment first where possible. Record incident time, affected order/event IDs, and actions in the incident log. Never copy OTPs, payment credentials, full customer contact details, or card information into tickets or logs.

## Failed Cashfree payment webhook

1. Check Sentry and `/api/webhooks/cashfree` logs for the masked order reference, signature result, and response status.
2. In Cashfree, confirm the payment state using the server API. A redirect or browser result is not authoritative.
3. If Cashfree reports success, invoke the supported reconciliation path or replay the verified webhook from Cashfree. Idempotency receipts make replays safe; do not edit payment rows by hand.
4. Confirm the order is paid, reserved stock is committed, and expected outbox rows exist. Escalate discrepancies to the payment owner before any manual refund.

## Dead notification

1. Inspect the outbox row by ID, event, channel, and masked recipient; review `last_error` and provider status.
2. Fix credentials, template approval/name, consent, or delivery configuration first.
3. Retry through the dispatcher after correcting the cause. Preserve the idempotency key and verify delivery callback/status afterward.
4. If the customer must be contacted manually, use the approved support process and record the outbox event reference.

## Stuck stock reservation

1. Find the pending order and reservation expiry; compare it with Cashfree's server-confirmed payment state.
2. For confirmed payment, run the normal reconciliation/webhook processing path so the reservation commits.
3. For confirmed failure/expiry, run the normal release path and verify available inventory. Never decrement stock directly to “unstick” an order.
4. Escalate any payment/order mismatch; preserve reservation and payment evidence until reconciled.

## WhatsApp template rejection

1. Identify the event and approved template name from settings; inspect Twilio callback/provider error without exposing recipient PII.
2. Pause the affected WhatsApp template mapping if it risks repeated rejection. Keep email delivery enabled where available.
3. Submit corrected copy/variables through Meta approval and verify the approved template in staging.
4. Retry eligible outbox rows only after approval; do not send business-initiated free-form WhatsApp messages outside the customer-service window.

## Roll back a bad deploy

1. Stop promotion and identify whether the fault is frontend, Edge Function, or schema related.
2. Roll back the Vercel deployment to the last known good build. Disable a faulty scheduled dispatcher or cron only through its managed configuration if it is causing repeated side effects.
3. Database migrations should be forward-fixed with a new migration. Do not erase migration history or manually edit production schema. Use a down migration only when it is explicitly safe and reviewed.
4. Reconcile payments, reservations, and outbox rows created during the incident; verify `/api/health`, key storefront flows, and webhook signatures after recovery.
5. Capture the timeline and follow up with a staging reproduction and restore-point review.

## Escalation and health

- Check `/api/health/live` (process liveness for load balancers), `/api/health` (deep Supabase database readiness), server/Vercel logs, Supabase health/metrics, Sentry, Cashfree dashboard, Twilio delivery callbacks, and SendGrid activity.
- Behind a multi-instance load balancer ([docker-compose.lb.yml](../infra/lb/docker-compose.lb.yml) / [nginx.vekara.conf](../infra/lb/nginx.vekara.conf)), verify `TRUSTED_PROXY_HEADERS=true`, ensure `/api/chat` keeps `proxy_buffering off`, point `/api/cron/payments/reconcile` at the single LB VIP endpoint rather than individual backend nodes, and roll instances one at a time waiting for `/api/health/live` before draining the next node.
- Treat provider status and database state as separate evidence; reconcile before changing order/payment records.
- Rotate exposed credentials promptly using [SECURITY.md](../SECURITY.md), then update staging and production secret stores separately.

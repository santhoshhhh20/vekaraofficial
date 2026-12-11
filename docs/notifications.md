# Notifications

Order and refund state changes insert event-specific rows into `notifications_outbox` in the same Postgres transaction. The Next.js request that changes state never calls a messaging provider. Supabase pg_cron invokes `dispatch-outbox` each minute; the Edge Function claims up to 50 rows using `FOR UPDATE SKIP LOCKED`, then calls the authenticated Next.js delivery endpoint. Attempts use delays of 1, 5, 15, 60, and 360 minutes. A sixth failed attempt is marked dead and creates an admin email alert.

Outbox keys are `{event}:{entity_id}:{channel}:{recipient}`. The Sheet worker additionally checks `orders.sheet_synced_at` and the order-number column before appending. Twilio callbacks update the row by `MessageSid`. Provider calls can still have an ambiguous outcome if a process dies after the remote provider accepts a message and before the database acknowledgement arrives; retries are idempotent at the outbox and Sheets levels, while email and WhatsApp providers may deliver a duplicate in that narrow failure window.

## WhatsApp

Configure `site_settings.whatsapp_templates` as a JSON object. Each key is a logical mapping name; each value includes the exact approved Meta template name and Twilio Content SID:

```json
{
  "order_placed": {"name":"vk_order_placed","content_sid":"HX..."},
  "order_shipped": {"name":"vk_order_shipped","content_sid":"HX..."},
  "order_out_for_delivery": {"name":"vk_order_out_for_delivery","content_sid":"HX..."},
  "order_delivered": {"name":"vk_order_delivered","content_sid":"HX..."},
  "order_cancelled": {"name":"vk_order_cancelled","content_sid":"HX..."},
  "refund_processed": {"name":"vk_refund_processed","content_sid":"HX..."},
  "return_update": {"name":"vk_return_update","content_sid":"HX..."},
  "admin_new_order": {"name":"vk_admin_new_order","content_sid":"HX..."},
  "admin_order_cancelled": {"name":"vk_admin_order_cancelled","content_sid":"HX..."},
  "admin_return_update": {"name":"vk_admin_return_update","content_sid":"HX..."}
}
```

Template variables are sent in the declared order, as numbered Twilio Content variables. Customer sends check the current `profiles.whatsapp_opt_in` value for each attempt; a missing or false consent is recorded as `provider_status=skipped_opt_out` and the row is acknowledged without sending. Admin recipients come from the explicitly configured `admin_whatsapp_numbers` setting. In development, set `TWILIO_WHATSAPP_SANDBOX_FROM` and join the Twilio sandbox. Production uses `TWILIO_WHATSAPP_FROM`. Configure the callback URL to `/api/webhooks/twilio/status` and register the same canonical URL in `TWILIO_STATUS_CALLBACK_URL`.

WhatsApp's customer-service window is a rolling 24-hour period that starts or resets when the customer sends your business a message. Within that window, a business may reply with free-form messages. Outside it, business-initiated messages must use a Meta-approved template. This implementation uses approved templates for transactional notifications, including messages sent within the window, and still checks the customer's opt-in each time. A template does not replace opt-in or Meta policy requirements.

## Email and sender domain

Transactional messages use SendGrid with React Email rendering. `SENDGRID_API_KEY` and `SENDGRID_FROM_EMAIL` are server-only. Before launch, authenticate the sending domain in SendGrid and publish its SPF and DKIM DNS records. Publish a DMARC policy for the same From domain, start with monitoring (`p=none`), review aggregate reports, then move to the enforcement level appropriate for the domain. Verify alignment and delivery in SendGrid before production traffic. Transactional order emails remain enabled even if the customer turns off optional email updates.

## Google Sheets

Provide `GOOGLE_SERVICE_ACCOUNT_JSON` and `GOOGLE_SHEET_ID` to the server, share the target spreadsheet with the service account, and set the `google_sheet_id` site setting to override the environment value. Create an `Orders` tab with columns: order number, date, customer name, masked phone, items summary, INR total, payment status, order status. The service masks all but the final four phone digits before writing to the shared sheet.

## Scheduler and secrets

The migration schedules `dispatch-outbox` every minute through pg_cron and pg_net. Before enabling it in a Supabase project, put the following values into Supabase Vault:

- `vekara_project_url`: the Supabase project URL used by pg_net.
- `vekara_dispatch_secret`: a random shared secret sent to the Edge Function.

Set Edge Function secrets `DISPATCH_SECRET`, `APP_ORIGIN`, `SUPABASE_URL`, and `SUPABASE_SERVICE_ROLE_KEY`. Set the same random value as the Next.js server's `CRON_SECRET`. The dispatcher endpoint disables JWT verification because it authenticates with this high-entropy secret. Rotate it in Vault, Supabase Edge secrets, and Vercel together.

## Preferences and events

The account page stores WhatsApp consent and optional email-update preference. Turning either preference off does not suppress transactional order, delivery, cancellation, return, or refund notices. The database creates event rows for each state change, customer channel, configured admin destination, and one Sheet row for each order. The notification service has no direct access to another module's tables; order and profile lookups go through their exported services.

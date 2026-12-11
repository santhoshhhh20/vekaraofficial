# Security inventory

Generated from repository source, 2026-12-09. Static inventory is not evidence of deployed state. Database items are migration declarations, including superseded definitions; staging catalog comparison remains required. “Not visible” requires transitive service review. No secret values are recorded.

## Routes

| Method | Path / source | Authentication | Role | Input validation | Rate limit | Envelope helper |
|---|---|---|---|---|---|---|
| GET, POST, DELETE | /api/account/addresses (app/api/account/addresses/route.ts) | Not visible in handler | Customer / public; see auth | Inline Zod | None visible | lib/api |
| POST | /api/account/deletion (app/api/account/deletion/route.ts) | Not visible in handler | Customer / public; see auth | confirmationSchema | "privacy-delete", [clientAddressKey(request)], 3600, 3)) return apiError("RATE_LIMITED", "Try again later.", 429); | lib/api |
| PATCH | /api/account/email (app/api/account/email/route.ts) | requireCustomerContext | Customer / public; see auth | Inline Zod | "email-change", [clientAddressKey(request)], 3600, 10)) { | lib/api |
| GET | /api/account/export (app/api/account/export/route.ts) | Not visible in handler | Customer / public; see auth | None visible | "privacy-export", [clientAddressKey(request)], 3600, 5)) return apiError("RATE_LIMITED", "Try exporting your account data again later.", 429); | lib/api |
| GET, PATCH | /api/account/notification-preferences (app/api/account/notification-preferences/route.ts) | requireCustomerContext | Customer / public; see auth | preferenceSchema | None visible | lib/api |
| GET, PATCH | /api/account/profile (app/api/account/profile/route.ts) | requireCustomerContext | Customer / public; see auth | updateSchema | None visible | lib/api |
| GET | /api/account/size-profile (app/api/account/size-profile/route.ts) | requireCustomerContext | Customer / public; see auth | None visible | None visible | lib/api |
| GET, POST, DELETE, PUT | /api/account/wishlist (app/api/account/wishlist/route.ts) | requireCustomerContext | Customer / public; see auth | itemSchema, mergeSchema | None visible | lib/api |
| GET | /api/admin/orders/live (app/api/admin/orders/live/route.ts) | requireAdminContext | admin (MFA gap B-01) | None visible | None visible | lib/api |
| POST | /api/admin/uploads/[bucket] (app/api/admin/uploads/[bucket]/route.ts) | requireAdminContext | admin (MFA gap B-01) | bucketSchema, uploadFileSchema | None visible | lib/api |
| POST | /api/auth/confirm (app/api/auth/confirm/route.ts) | Not visible in handler | Customer / public; see auth | schema | None visible | lib/api |
| POST | /api/auth/email-otp (app/api/auth/email-otp/route.ts) | Not visible in handler | Customer / public; see auth | schema | "email-otp-send", [ip, email], 900, 15);; "email-otp-verify", [ip, email], 900, 20); | lib/api |
| POST | /api/auth/forgot-password (app/api/auth/forgot-password/route.ts) | Not visible in handler | Customer / public; see auth | schema | "forgot-password", [ip, parsed.data.email.toLowerCase()], 900, 10)) { | lib/api |
| POST | /api/auth/login (app/api/auth/login/route.ts) | Not visible in handler | Customer / public; see auth | schema | "login-ip", [ip], 900, 30),; "login-account", [email], 900, 15), | lib/api |
| POST | /api/auth/logout (app/api/auth/logout/route.ts) | Not visible in handler | Customer / public; see auth | None visible | None visible | lib/api |
| POST | /api/auth/magic-link (app/api/auth/magic-link/route.ts) | Not visible in handler | Customer / public; see auth | schema | "magic-link", [ip, parsed.data.email.toLowerCase()], 900, 10)) { | lib/api |
| POST | /api/auth/otp (app/api/auth/otp/route.ts) | Not visible in handler | Customer / public; see auth | None visible | None visible | lib/api |
| POST | /api/auth/phone-otp (app/api/auth/phone-otp/route.ts) | Not visible in handler | Customer / public; see auth | None visible | None visible | lib/api |
| POST | /api/auth/reset-password (app/api/auth/reset-password/route.ts) | Not visible in handler | Customer / public; see auth | schema | None visible | lib/api |
| POST | /api/auth/signup (app/api/auth/signup/route.ts) | Not visible in handler | Customer / public; see auth | schema | "signup", [clientAddressKey(request)], 3600, 15)) { | lib/api |
| GET | /api/banners (app/api/banners/route.ts) | Not visible in handler | Customer / public; see auth | None visible | None visible | lib/api |
| POST | /api/cart/items (app/api/cart/items/route.ts) | Optional session | Customer / public; see auth | cartItemSchema | "cart-write", [clientAddressKey(request)], 60, 120)) return apiError("RATE_LIMITED", "Too many cart changes. Try again shortly.", 429); } | lib/api |
| PATCH, DELETE | /api/cart/items/[variantId] (app/api/cart/items/[variantId]/route.ts) | Optional session | Customer / public; see auth | cartItemSchema | "cart-write", [clientAddressKey(request)], 60, 120)) return apiError("RATE_LIMITED", "Too many cart changes. Try again shortly.", 429); }; "cart-write", [clientAddressKey(request)], 60, 120)) return apiError("RATE_LIMITED", "Too many cart changes. Try again shortly.", 429); } | lib/api |
| POST | /api/cart/merge (app/api/cart/merge/route.ts) | requireCustomerContext | Customer / public; see auth | None visible | None visible | lib/api |
| GET, POST | /api/cart/quote (app/api/cart/quote/route.ts) | Optional session | Customer / public; see auth | quoteSchema | None visible | lib/api |
| GET | /api/cart (app/api/cart/route.ts) | Optional session | Customer / public; see auth | None visible | None visible | lib/api |
| POST | /api/chat/clear (app/api/chat/clear/route.ts) | Not visible in handler | Customer / public; see auth | None visible | None visible | lib/api |
| GET | /api/chat/history (app/api/chat/history/route.ts) | Not visible in handler | Customer / public; see auth | None visible | None visible | lib/api |
| POST | /api/chat (app/api/chat/route.ts) | Optional session | Customer / public; see auth | ChatMessageInputSchema | Delegated | lib/api |
| GET | /api/chat/status (app/api/chat/status/route.ts) | Not visible in handler | Customer / public; see auth | None visible | None visible | lib/api |
| POST | /api/checkout (app/api/checkout/route.ts) | Optional session | Customer / public; see auth | checkoutSchema, idempotencySchema | "checkout", [clientAddressKey(request)], 600, 10)) {; "checkout-coupon", [clientAddressKey(request), user?.id ?? guest?.token ?? "guest"], 900, 5)) { | lib/api |
| POST | /api/checkout/test-pay (app/api/checkout/test-pay/route.ts) | Optional session | Customer / public; see auth | checkoutSchema | "checkout-test-pay", [user?.id ?? clientAddressKey(request)], 3600, 30)) { | lib/api |
| GET | /api/cron/payments/reconcile (app/api/cron/payments/reconcile/route.ts) | Shared credential (review) | Customer / public; see auth | None visible | None visible | lib/api |
| GET | /api/example (app/api/example/route.ts) | Not visible in handler | Customer / public; see auth | None visible | None visible | lib/api |
| GET | /api/health/live (app/api/health/live/route.ts) | Not visible in handler | Customer / public; see auth | None visible | None visible | lib/api |
| GET | /api/health (app/api/health/route.ts) | Not visible in handler | Customer / public; see auth | None visible | None visible | lib/api |
| POST | /api/internal/notifications/deliver (app/api/internal/notifications/deliver/route.ts) | Shared credential (review) | Customer / public; see auth | bodySchema | None visible | lib/api |
| GET | /api/orders (app/api/orders/route.ts) | requireCustomerContext | Customer / public; see auth | querySchema | None visible | lib/api |
| POST | /api/orders/track (app/api/orders/track/route.ts) | Not visible in handler | Customer / public; see auth | trackSchema | "order-track", [ip], 900, 15)) { | lib/api |
| POST | /api/orders/[orderId]/cancel (app/api/orders/[orderId]/cancel/route.ts) | requireCustomerContext | Customer / public; see auth | uuidSchema | None visible | lib/api |
| GET | /api/orders/[orderId] (app/api/orders/[orderId]/route.ts) | requireCustomerContext | Customer / public; see auth | uuidSchema | None visible | lib/api |
| GET | /api/payments/confirm (app/api/payments/confirm/route.ts) | Optional session | Customer / public; see auth | Inline Zod | "payment-confirm", [clientAddressKey(request), parsed.data], 600, 20)) return apiError("RATE_LIMITED", "Too many status checks. Try again shortly.", 429); | lib/api |
| GET | /api/products/recent (app/api/products/recent/route.ts) | Optional session | Customer / public; see auth | uuidSchema | None visible | lib/api |
| GET | /api/products (app/api/products/route.ts) | Not visible in handler | Customer / public; see auth | paginationSchema | None visible | lib/api |
| GET | /api/products/search (app/api/products/search/route.ts) | Not visible in handler | Customer / public; see auth | querySchema | None visible | lib/api |
| POST | /api/products/views (app/api/products/views/route.ts) | Optional session | Customer / public; see auth | schema | "product-view", [clientAddressKey(request)], 3600, 120)) return apiError("RATE_LIMITED", "Product view rate limit exceeded.", 429); | lib/api |
| GET | /api/products/[slug]/related (app/api/products/[slug]/related/route.ts) | Not visible in handler | Customer / public; see auth | slugSchema | None visible | lib/api |
| GET, POST | /api/products/[slug]/reviews (app/api/products/[slug]/reviews/route.ts) | requireCustomerContext | Customer / public; see auth | slugSchema, reviewCreateSchema | None visible | lib/api |
| GET | /api/products/[slug] (app/api/products/[slug]/route.ts) | Not visible in handler | Customer / public; see auth | slugSchema | None visible | lib/api |
| GET | /api/realtime/token (app/api/realtime/token/route.ts) | requireAdminContext | admin (MFA gap B-01) | None visible | None visible | lib/api |
| GET | /api/reviews (app/api/reviews/route.ts) | Not visible in handler | Customer / public; see auth | None visible | None visible | lib/api |
| GET | /api/sizing/catalog (app/api/sizing/catalog/route.ts) | Optional session | Customer / public; see auth | None visible | None visible | lib/api |
| POST | /api/sizing/recommendation (app/api/sizing/recommendation/route.ts) | Optional session | Customer / public; see auth | schema | "size-finder", [clientAddressKey(request)], 300, 20)) return apiError("RATE_LIMITED", "Try again in a few minutes.", 429); | lib/api |
| POST | /api/webhooks/cashfree (app/api/webhooks/cashfree/route.ts) | Provider signature | Customer / public; see auth | rootSchema, paymentSchema, refundSchema | None visible | lib/api |
| POST | /api/webhooks/twilio/status (app/api/webhooks/twilio/status/route.ts) | Provider signature | Customer / public; see auth | None visible | None visible | lib/api |
| GET | /auth/callback (app/auth/callback/route.ts) | Not visible in handler | Customer / public; see auth | None visible | None visible | Non-JSON redirect / inspect |

## Server actions

| Action / source | Auth / role | Input schema | Rate limit | Envelope |
|---|---|---|---|---|
| beginAdminTotpSetup (app/(admin)/actions.ts) | Admin identity only | None directly / delegated | None directly | Raw return / throws |
| verifyAdminTotp (app/(admin)/actions.ts) | Admin identity only | Zod | None directly | Raw return / throws |
| saveAdminRecord (app/(admin)/actions.ts) | Admin context | Zod | None directly | Raw return / throws |
| saveAdminRecordSafe (app/(admin)/actions.ts) | Delegated: review caller chain | None directly / delegated | None directly | Action result (not API envelope) |
| deleteAdminRecordSafe (app/(admin)/actions.ts) | Delegated: review caller chain | None directly / delegated | None directly | Action result (not API envelope) |
| createAdminProductWithDetails (app/(admin)/actions.ts) | Admin context | Zod | None directly | Action result (not API envelope) |
| listAdminRecords (app/(admin)/actions.ts) | Admin context | Zod | None directly | Raw return / throws |
| deleteAdminRecord (app/(admin)/actions.ts) | Admin context | Zod | None directly | Raw return / throws |
| getAdminDashboardOrders (app/(admin)/actions.ts) | Admin context | None directly / delegated | None directly | Raw return / throws |
| changeAdminOrderStatus (app/(admin)/actions.ts) | Admin context | Zod | None directly | Raw return / throws |
| createAdminShipment (app/(admin)/actions.ts) | Admin context | Zod | None directly | Raw return / throws |
| initiateAdminRefund (app/(admin)/actions.ts) | Admin context | Zod | None directly | Raw return / throws |
| updateAdminPaymentSettings (app/(admin)/actions.ts) | Admin context | Zod | None directly | Raw return / throws |
| saveChatSettingsAction (app/(admin)/admin/chat/actions.ts) | Admin context | Zod | None directly | Action result (not API envelope) |
| saveChatFaqAction (app/(admin)/admin/chat/actions.ts) | Admin context | Zod | None directly | Action result (not API envelope) |
| deleteChatFaqAction (app/(admin)/admin/chat/actions.ts) | Admin context | None directly / delegated | None directly | Action result (not API envelope) |
| getAdminChatSnapshotAction (app/(admin)/admin/chat/actions.ts) | Admin context | None directly / delegated | None directly | Raw return / throws |

## Database declarations

| Kind | Name | Migration source |
|---|---|---|
| function | public.health_check | supabase/migrations/20261202000000_health_check.sql |
| table | public.profiles | supabase/migrations/20261202095345_vekara_core_schema.sql |
| table | public.addresses | supabase/migrations/20261202095345_vekara_core_schema.sql |
| table | public.brands | supabase/migrations/20261202095345_vekara_core_schema.sql |
| table | public.categories | supabase/migrations/20261202095345_vekara_core_schema.sql |
| table | public.products | supabase/migrations/20261202095345_vekara_core_schema.sql |
| table | public.product_variants | supabase/migrations/20261202095345_vekara_core_schema.sql |
| table | public.product_images | supabase/migrations/20261202095345_vekara_core_schema.sql |
| table | public.size_charts | supabase/migrations/20261202095345_vekara_core_schema.sql |
| table | public.size_chart_rows | supabase/migrations/20261202095345_vekara_core_schema.sql |
| table | public.banners | supabase/migrations/20261202095345_vekara_core_schema.sql |
| table | public.coupons | supabase/migrations/20261202095345_vekara_core_schema.sql |
| table | public.carts | supabase/migrations/20261202095345_vekara_core_schema.sql |
| table | public.cart_items | supabase/migrations/20261202095345_vekara_core_schema.sql |
| table | public.wishlist_items | supabase/migrations/20261202095345_vekara_core_schema.sql |
| table | public.orders | supabase/migrations/20261202095345_vekara_core_schema.sql |
| table | public.order_items | supabase/migrations/20261202095345_vekara_core_schema.sql |
| table | public.order_status_history | supabase/migrations/20261202095345_vekara_core_schema.sql |
| table | public.shipments | supabase/migrations/20261202095345_vekara_core_schema.sql |
| table | public.payments | supabase/migrations/20261202095345_vekara_core_schema.sql |
| table | public.refunds | supabase/migrations/20261202095345_vekara_core_schema.sql |
| table | public.size_profiles | supabase/migrations/20261202095345_vekara_core_schema.sql |
| table | public.product_views | supabase/migrations/20261202095345_vekara_core_schema.sql |
| table | public.product_relations | supabase/migrations/20261202095345_vekara_core_schema.sql |
| table | public.notifications_outbox | supabase/migrations/20261202095345_vekara_core_schema.sql |
| table | public.audit_logs | supabase/migrations/20261202095345_vekara_core_schema.sql |
| table | public.site_settings | supabase/migrations/20261202095345_vekara_core_schema.sql |
| table | public.stock_reservations | supabase/migrations/20261202095345_vekara_core_schema.sql |
| table | private.order_number_counters | supabase/migrations/20261202095345_vekara_core_schema.sql |
| function | private.set_updated_at | supabase/migrations/20261202095345_vekara_core_schema.sql |
| function | private.assign_order_number | supabase/migrations/20261202095345_vekara_core_schema.sql |
| function | private.is_admin | supabase/migrations/20261202095345_vekara_core_schema.sql |
| function | private.bootstrap_profile | supabase/migrations/20261202095345_vekara_core_schema.sql |
| function | public.reserve_stock | supabase/migrations/20261202095345_vekara_core_schema.sql |
| function | public.commit_order_stock | supabase/migrations/20261202095345_vekara_core_schema.sql |
| function | public.release_order_stock | supabase/migrations/20261202095345_vekara_core_schema.sql |
| function | public.expire_stock_reservations | supabase/migrations/20261202095345_vekara_core_schema.sql |
| function | private.sync_order_stock_after_payment | supabase/migrations/20261202095345_vekara_core_schema.sql |
| Schedule / publication / storage | insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types) values   ('product-images','product-images',true,10485760,array['image/jpeg','image/png','image/webp']),   ('banners','banners',true,15728640,array['image/jpeg','image/png','image/webp']),   ('invoices','invoices',false,20971520,array['application/pdf']) on conflict (id) do update set name = excluded.name, public = excluded.public,   file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types | supabase/migrations/20261202095345_vekara_core_schema.sql |
| Schedule / publication / storage | alter publication supabase_realtime add table public.%I', t) | supabase/migrations/20261202095345_vekara_core_schema.sql |
| table | private.checkout_idempotency | supabase/migrations/20261202101515_backend_api_support.sql |
| function | public.create_checkout_order | supabase/migrations/20261202101515_backend_api_support.sql |
| function | public.transition_order | supabase/migrations/20261202101515_backend_api_support.sql |
| function | private.enforce_cart_item_stock | supabase/migrations/20261202101515_backend_api_support.sql |
| function | public.set_cart_item_quantity | supabase/migrations/20261202101515_backend_api_support.sql |
| function | public.merge_guest_cart | supabase/migrations/20261202101515_backend_api_support.sql |
| function | public.create_order_shipment | supabase/migrations/20261202101515_backend_api_support.sql |
| function | public.request_refund | supabase/migrations/20261202101515_backend_api_support.sql |
| table | private.rate_limit_buckets | supabase/migrations/20261202104437_security_hardening.sql |
| table | private.phone_otp_challenges | supabase/migrations/20261202104437_security_hardening.sql |
| table | private.webhook_receipts | supabase/migrations/20261202104437_security_hardening.sql |
| function | public.consume_rate_limit | supabase/migrations/20261202104437_security_hardening.sql |
| function | public.begin_phone_otp | supabase/migrations/20261202104437_security_hardening.sql |
| function | public.claim_phone_otp_attempt | supabase/migrations/20261202104437_security_hardening.sql |
| function | public.finish_phone_otp | supabase/migrations/20261202104437_security_hardening.sql |
| function | public.record_verified_webhook | supabase/migrations/20261202104437_security_hardening.sql |
| function | public.process_cashfree_payment_webhook | supabase/migrations/20261202104437_security_hardening.sql |
| function | private.sync_order_stock_after_payment | supabase/migrations/20261202104437_security_hardening.sql |
| function | public.delete_account_personal_data | supabase/migrations/20261202104437_security_hardening.sql |
| Schedule / publication / storage | cron.schedule('vekara-security-data-cleanup','17 3 * * *', $job$   delete from private.rate_limit_buckets where reset_at < pg_catalog.now() - interval '1 day' | supabase/migrations/20261202104437_security_hardening.sql |
| function | private.bootstrap_profile | supabase/migrations/20261202120202_auth_phone_verification.sql |
| function | private.sync_profile_auth_verification | supabase/migrations/20261202120202_auth_phone_verification.sql |
| function | public.can_access_checkout_order | supabase/migrations/20261202121826_cashfree_refunds.sql |
| function | public.process_cashfree_refund_webhook | supabase/migrations/20261202121826_cashfree_refunds.sql |
| function | public.apply_cashfree_payment_event | supabase/migrations/20261202121826_cashfree_refunds.sql |
| function | private.enqueue_notification | supabase/migrations/20261202124527_notifications_outbox_dispatcher.sql |
| function | private.notification_order_payload | supabase/migrations/20261202124527_notifications_outbox_dispatcher.sql |
| function | private.enqueue_order_sheet_row | supabase/migrations/20261202124527_notifications_outbox_dispatcher.sql |
| function | private.enqueue_order_status_notifications | supabase/migrations/20261202124527_notifications_outbox_dispatcher.sql |
| function | private.enqueue_refund_processed | supabase/migrations/20261202124527_notifications_outbox_dispatcher.sql |
| function | public.request_refund | supabase/migrations/20261202124527_notifications_outbox_dispatcher.sql |
| function | public.transition_order | supabase/migrations/20261202124527_notifications_outbox_dispatcher.sql |
| function | public.claim_notification_outbox | supabase/migrations/20261202124527_notifications_outbox_dispatcher.sql |
| function | public.finish_notification_attempt | supabase/migrations/20261202124527_notifications_outbox_dispatcher.sql |
| function | public.update_twilio_outbox_status | supabase/migrations/20261202124527_notifications_outbox_dispatcher.sql |
| Schedule / publication / storage | cron.schedule('vekara-notifications-dispatch','* * * * *',$job$   select net.http_post(     url := (select decrypted_secret from vault.decrypted_secrets where name='vekara_project_url') \|\| '/functions/v1/dispatch-outbox',     headers := jsonb_build_object('Content-Type','application/json','x-dispatch-secret',(select decrypted_secret from vault.decrypted_secrets where name='vekara_dispatch_secret')),     body := '{}'::jsonb,     timeout_milliseconds := 10000   ) | supabase/migrations/20261202124527_notifications_outbox_dispatcher.sql |
| function | public.refresh_product_relations | supabase/migrations/20261202133641_recommendations_nightly_precompute.sql |
| function | public.product_co_occurrence | supabase/migrations/20261202133641_recommendations_nightly_precompute.sql |
| Schedule / publication / storage | cron.schedule('vekara-related-products-nightly','0 3 * * *','select public.refresh_product_relations() | supabase/migrations/20261202133641_recommendations_nightly_precompute.sql |
| table | public.product_reviews | supabase/migrations/20261203170000_admin_portal_reviews_tracking.sql |
| function | public.refresh_product_relations | supabase/migrations/20261205230000_db_production_hardening.sql |
| function | public.cleanup_stale_guest_carts | supabase/migrations/20261205230000_db_production_hardening.sql |
| Schedule / publication / storage | cron.schedule(       'vekara-cleanup-guest-carts',       '15 3 * * *',       'select public.cleanup_stale_guest_carts(interval ''7 days'') | supabase/migrations/20261205230000_db_production_hardening.sql |
| table | public.auth_credentials | supabase/migrations/20261206110000_custom_email_auth.sql |
| table | public.auth_email_tokens | supabase/migrations/20261206110000_custom_email_auth.sql |
| table | public.auth_sessions | supabase/migrations/20261206110000_custom_email_auth.sql |
| function | public.delete_account_personal_data | supabase/migrations/20261206110000_custom_email_auth.sql |
| table | public.chat_sessions | supabase/migrations/20261206180000_ai_chat.sql |
| table | public.chat_messages | supabase/migrations/20261206180000_ai_chat.sql |
| table | public.chat_rate_limits | supabase/migrations/20261206180000_ai_chat.sql |
| table | public.chat_usage_daily | supabase/migrations/20261206180000_ai_chat.sql |
| table | public.chat_faq | supabase/migrations/20261206180000_ai_chat.sql |
| function | public.chat_rate_hit | supabase/migrations/20261206180000_ai_chat.sql |
| function | public.chat_budget_consume | supabase/migrations/20261206180000_ai_chat.sql |
| function | public.chat_usage_add_tokens | supabase/migrations/20261206180000_ai_chat.sql |
| Schedule / publication / storage | alter publication supabase_realtime add table public.chat_sessions | supabase/migrations/20261206180000_ai_chat.sql |
| Schedule / publication / storage | cron.schedule(       'chat-retention',       '0 3 * * *',       $job$ delete from public.chat_sessions where expires_at < now() | supabase/migrations/20261206180000_ai_chat.sql |
| Schedule / publication / storage | cron.schedule(       'chat-rate-cleanup',       '*/10 * * * *',       $job$ delete from public.chat_rate_limits where expires_at < now() | supabase/migrations/20261206180000_ai_chat.sql |

## Environment names

| Variable | Classification | Referencing files |
|---|---|---|
| ADAPTION_API_KEY | Server / build only | modules/chat/aiClient.ts, modules/chat/service.ts, .env.example, .env.local (name only) |
| ADAPTION_BASE_URL | Server / build only | modules/chat/aiClient.ts, .env.example, .env.local (name only) |
| ADAPTION_MODEL | Server / build only | modules/chat/aiClient.ts, .env.example, .env.local (name only) |
| ADDITIONAL_ALLOWED_ORIGINS | Server / build only | lib/security/request.ts, .env.example |
| APP_VERSION | Server / build only | app/api/health/live/route.ts, app/api/health/route.ts, .env.example |
| AUTH_SESSION_SECRET | Server / build only | lib/auth/session.ts, .env.example, .env.local (name only) |
| CASHFREE_APP_ID | Server / build only | app/(store)/checkout/page.tsx, app/api/webhooks/cashfree/route.ts, lib/cashfree/index.ts, modules/checkout/services/test-checkout.service.ts, modules/payments/services/payments.service.ts, .env.example |
| CASHFREE_BASE_URL | Server / build only | app/(store)/checkout/page.tsx, lib/cashfree/index.ts, modules/checkout/services/test-checkout.service.ts, modules/payments/services/payments.service.ts, .env.example |
| CASHFREE_SECRET_KEY | Server / build only | app/(store)/checkout/page.tsx, app/api/webhooks/cashfree/route.ts, lib/cashfree/index.ts, modules/checkout/services/test-checkout.service.ts, modules/payments/services/payments.service.ts, .env.example |
| CASHFREE_WEBHOOK_SECRET | Server / build only | app/api/webhooks/cashfree/route.ts, .env.example |
| CHAT_AI_TIMEOUT_MS | Server / build only | modules/chat/aiClient.ts, .env.example, .env.local (name only) |
| CHAT_ENABLED | Server / build only | modules/chat/service.ts, .env.example, .env.local (name only) |
| CRON_SECRET | Server / build only | app/api/cron/payments/reconcile/route.ts, app/api/internal/notifications/deliver/route.ts, .env.example |
| DATABASE_URL | Server / build only | .env.example, .env.local (name only) |
| DIRECT_URL | Server / build only | .env.example, .env.local (name only) |
| GOOGLE_PLACES_API_KEY | Server / build only | modules/reviews/services/reviews.service.ts, .env.example |
| GOOGLE_PLACE_ID | Server / build only | modules/reviews/services/reviews.service.ts, .env.example |
| GOOGLE_SERVICE_ACCOUNT_JSON | Server / build only | modules/notifications/services/index.tsx, .env.example |
| GOOGLE_SHEET_ID | Server / build only | modules/notifications/services/index.tsx, .env.example |
| NEXT_OUTPUT_STANDALONE | Server / build only | next.config.ts |
| NEXT_PUBLIC_APP_URL | Public | app/(store)/checkout/page.tsx, app/api/cart/merge/route.ts, app/api/chat/route.ts, app/layout.tsx, app/robots.ts, app/sitemap.ts, lib/security/phone-proof.ts, lib/security/request.ts, lib/supabase/guest-cart.ts, modules/checkout/services/checkout.service.ts, modules/checkout/services/test-checkout.service.ts, modules/notifications/services/index.tsx, modules/users/services/custom-auth.service.tsx, .env.example, .env.local (name only) |
| NEXT_PUBLIC_MAILPIT_URL | Public | app/(admin)/admin/login/page.tsx, app/login/page.tsx, .env.example, .env.local (name only) |
| NEXT_PUBLIC_SENTRY_DSN | Public | .env.example |
| NEXT_PUBLIC_SUPABASE_ANON_KEY | Public | lib/supabase/browser-client.ts, lib/supabase/health-client.ts, lib/supabase/server-client.ts, .env.example, .env.local (name only) |
| NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY | Public | lib/supabase/browser-client.ts, lib/supabase/health-client.ts, lib/supabase/server-client.ts, .env.example, .env.local (name only) |
| NEXT_PUBLIC_SUPABASE_URL | Public | lib/supabase/browser-client.ts, .env.example, .env.local (name only) |
| NODE_ENV | Server / build only | app/(store)/checkout/page.tsx, app/api/cart/merge/route.ts, app/api/chat/route.ts, lib/auth/session.ts, lib/security/phone-proof.ts, lib/supabase/guest-cart.ts, lib/twilio/index.ts, modules/chat/session.ts, modules/checkout/services/test-checkout.service.ts, modules/users/services/custom-auth.service.tsx, next.config.ts |
| REDIS_URL | Server / build only | lib/cache/redis-cache-handler.cjs, next.config.ts, .env.example |
| SENDGRID_API_KEY | Server / build only | lib/email/mailer.ts, .env.example |
| SENDGRID_FROM_EMAIL | Server / build only | lib/email/mailer.ts, .env.example |
| SENTRY_DSN | Server / build only | .env.example |
| SMTP_FROM_EMAIL | Server / build only | lib/email/mailer.ts, .env.example, .env.local (name only) |
| SMTP_HOST | Server / build only | lib/email/mailer.ts, .env.example, .env.local (name only) |
| SMTP_PASS | Server / build only | lib/email/mailer.ts, .env.example, .env.local (name only) |
| SMTP_PORT | Server / build only | lib/email/mailer.ts, .env.example, .env.local (name only) |
| SMTP_USER | Server / build only | lib/email/mailer.ts, .env.example, .env.local (name only) |
| SUPABASE_SECRET_KEY | Server / build only | lib/auth/session.ts, lib/security/phone-proof.ts, lib/security/request.ts, lib/supabase/server-client.ts, modules/admin/repositories/index.ts, .env.example, .env.local (name only) |
| SUPABASE_SERVICE_ROLE_KEY | Server / build only | lib/auth/session.ts, lib/security/phone-proof.ts, lib/security/request.ts, lib/supabase/server-client.ts, modules/admin/repositories/index.ts, .env.example |
| SUPABASE_URL | Server / build only | lib/supabase/health-client.ts, lib/supabase/server-client.ts, modules/admin/repositories/index.ts, .env.example, .env.local (name only) |
| TRUSTED_PROXY_HEADERS | Server / build only | lib/security/request.ts, .env.example |
| TWILIO_ACCOUNT_SID | Server / build only | lib/twilio/index.ts, .env.example |
| TWILIO_AUTH_TOKEN | Server / build only | lib/twilio/index.ts, .env.example |
| TWILIO_STATUS_CALLBACK_URL | Server / build only | app/api/webhooks/twilio/status/route.ts, lib/twilio/index.ts, .env.example |
| TWILIO_VERIFY_SERVICE_SID | Server / build only | lib/twilio/index.ts, .env.example |
| TWILIO_WHATSAPP_FROM | Server / build only | lib/twilio/index.ts, .env.example |
| TWILIO_WHATSAPP_SANDBOX_FROM | Server / build only | lib/twilio/index.ts, .env.example |

## Integrations and callbacks

Credentials are referenced by environment name in lib/env.ts and supplied by the deployment secret manager or local .env.local; deployed custody is unverified.

| Integration | Credential names | Boundary / callback |
|---|---|---|
| Supabase | SUPABASE_SECRET_KEY, SUPABASE_SERVICE_ROLE_KEY, public publishable/anon key | lib/supabase; public catalog plus privileged repositories |
| Cashfree | CASHFREE_APP_ID, CASHFREE_SECRET_KEY, CASHFREE_WEBHOOK_SECRET | /api/webhooks/cashfree; hosted checkout |
| Twilio | TWILIO_AUTH_TOKEN, TWILIO_ACCOUNT_SID | /api/webhooks/twilio/status; inbound STOP route absent |
| Email | SENDGRID_API_KEY, SMTP_PASS | lib/email; Resend absent |
| Google Sheets | GOOGLE_SERVICE_ACCOUNT_JSON | notifications service; GOOGLE_SHEET_ID |
| Google Places | GOOGLE_PLACES_API_KEY | reviews service |
| Adaption | ADAPTION_API_KEY | modules/chat/aiClient.ts |
| Sentry | SENTRY_DSN | instrumentation.ts |
| Outbox worker | CRON_SECRET | /api/internal/notifications/deliver; Supabase edge function |
| Redis | REDIS_URL | optional shared cache |
| Python sidecar | No implementation found | Not applicable in checked source |

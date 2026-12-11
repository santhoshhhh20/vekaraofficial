# Vekara production architecture

```text
Browser / Cashfree / Twilio / Supabase Edge Function
                    |
             Cloudflare DNS + TLS + WAF
                    |
           Cloudflare origin secret header
                    |
              Railway web service
             Next.js 16 standalone
          /          |            \
   Railway Redis  Supabase     External APIs
   shared cache   Postgres      Cashfree, Adaption,
                  RLS/RPC       SendGrid/SMTP, Twilio,
                  Storage       Google, Sentry
                  Realtime
                  Edge Functions

   Railway cron (every 10 min) --private HTTP--> web reconcile route
   Supabase Edge Function (scheduled) --HTTPS--> notification delivery route
```

The existing Next.js service owns pages, Route Handlers, Server Actions, and modules. Only repositories access Supabase tables. Stateful orders, payments, sessions, stock, rate limits, and notification leases are in PostgreSQL; Redis holds disposable Next.js cache entries. The web container must not rely on local files surviving a restart. Uploads use Supabase Storage.

## Request paths

| Flow | Path |
| --- | --- |
| Page | Browser → Cloudflare → Railway → Server Component → service → repository → Supabase |
| Authenticated API | Browser → Cloudflare → Railway Route Handler → cookie/CSRF/rate limit → service → repository |
| Checkout | Browser → checkout Route Handler/Action → checkout service → transactional database RPC → Cashfree order creation |
| Payment callback | Cashfree → Cloudflare `/api/webhooks/cashfree` → raw-body HMAC check → idempotent payment repository/RPC |
| Chat | Browser → Cloudflare `/api/chat` (cache bypass) → auth/guards/budget → Adaption API → guarded SSE response |
| Notification | Database transaction writes outbox → scheduled Supabase `dispatch-outbox` claims lease → web delivery route → provider → attempt finalized; current request-side services can also attempt delivery after commit |
| Reconciliation | Railway scheduled one-shot container → private web reconciliation route → Cashfree status → idempotent payment repository/RPC |

The Cloudflare Request Header Transform Rule overwrites `x-vekara-origin-secret`. The production Next.js proxy requires it on dynamic requests, while `/api/health/live` and static assets remain reachable for routing and health checks. `CF-Connecting-IP` is used only when this header matches. Rotate the shared secret in Cloudflare and Railway together. Do not distribute it to browsers.

The direct Railway hostname can still expose excluded static paths and liveness; it cannot call application routes without the origin secret. The cron service sends that header over Railway private networking. Cloudflare cache rules bypass dynamic routes and honor Next.js immutable static asset headers. Multiple web replicas require the same build, public build-time variables, session secret, and Redis; rolling build skew should be tested before increasing replicas.

Current order/payment request paths may also call `dispatchOrderStatusEmails` after the database transaction. Its outbox lease limits competing deliveries, but provider I/O remains in the request path. Move those delivery attempts fully to the scheduled worker before treating the architecture as compliant with the repository's outbox rule.

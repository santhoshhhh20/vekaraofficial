# Architecture

```mermaid
flowchart LR
  Browser[Customer browser]
  LB[Load Balancer<br/>Nginx / ALB / Cloudflare / Caddy]
  Vercel[Next.js Instances<br/>Route Handlers / Server Actions]
  Redis[(Optional Redis Cache<br/>revalidateTag Sync)]
  subgraph Supabase[Supabase]
    PG[(Postgres)]
    Auth[Auth]
    Storage[Storage]
    Realtime[Realtime]
    Edge[Outbox dispatcher<br/>Edge Function]
    Cron[pg_cron]
  end
  Cashfree[Cashfree Payment Gateway]
  Twilio[Twilio<br/>WhatsApp + Verify]
  SendGrid[SendGrid Email]
  Sheets[Google Sheets API<br/>Service Account]
  Browser -->|HTTPS| LB
  LB -->|HTTP keep-alive + Forwarded Headers| Vercel
  LB -.->|Liveness GET /api/health/live| Vercel
  Vercel <-.->|Shared Data Cache| Redis
  Vercel -->|Repositories / RPC| PG
  Vercel <--> Auth
  Vercel --> Storage
  PG --> Realtime
  Vercel -->|Create payment / webhook| Cashfree
  Vercel -->|OTP requests| Twilio
  PG -->|Same-transaction outbox rows| Edge
  Cron -->|Scheduled dispatch| Edge
  Edge -->|Claim and mark events| PG
  Edge -->|WhatsApp delivery| Twilio
  Edge -->|Email delivery| SendGrid
  Vercel -->|Authorized sheet sync| Sheets
```

The browser calls a Route Handler or Server Action, which calls a module service, then a repository. Repositories alone access Supabase tables. Modules interact through exported services and never query another module's tables.

A transaction writes business state and any required `notifications_outbox` event together. Requests never send notifications inline. `pg_cron` invokes the Supabase dispatcher Edge Function, which delivers WhatsApp and email using Twilio and SendGrid.

The deep readiness route (`/api/health`) executes the migration-defined `health_check()` RPC and reports the app version after a successful database probe. Load balancers should poll `GET /api/health/live` (zero database calls) for target liveness checks. Auth, cart, rate limiting, and AI chat state live in Postgres so backend nodes stay stateless without sticky sessions; set `REDIS_URL` and `TRUSTED_PROXY_HEADERS=true` when scaling across multiple self-hosted containers behind [nginx.vekara.conf](../infra/lb/nginx.vekara.conf).

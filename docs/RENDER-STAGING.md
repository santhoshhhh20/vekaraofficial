# Render staging deployment

The existing `vekaraofficial` Render Free web service hosts the complete Next.js app (storefront and API Route Handlers) from `frontend/`. `backend/supabase/` contains the Supabase migrations and is not a separate HTTP server. This is a noncommercial browse-only staging site; account, cart changes, checkout, orders, and payments remain disabled.

## Existing web service settings

In [Render Settings](https://dashboard.render.com/web/srv-dcekn2nf3r2c73d1t4n0/settings):

| Setting | Value |
| --- | --- |
| Compute | Free |
| Branch | `production-deployment` |
| Root Directory | `frontend` |
| Runtime | Node |
| Build Command | `corepack enable && pnpm install --frozen-lockfile && NODE_OPTIONS=--max-old-space-size=4096 pnpm build` |
| Start Command | `corepack enable && pnpm exec next start -H 0.0.0.0 -p $PORT` |
| Health Check Path | `/api/health/live` |

The `frontend/.node-version` file pins Node 22.22.0. Render supplies `PORT` at runtime. Keep auto-deploy enabled for the application branch.

The build-only `NODE_OPTIONS` setting gives Next.js type checking enough heap on Render's Hobby Starter build pipeline. It does not raise memory use for the running Free service.
The app also limits Render static generation to two workers so the build stays within that pipeline's memory limit.

## Environment

Configure these in Render's Environment page for this service. Set the `NEXT_PUBLIC_` values before building because Next.js embeds them in the browser bundle.

| Variable | Value |
| --- | --- |
| `VEKARA_DEPLOYMENT_TARGET` | `render` |
| `VEKARA_DEMO_MODE` | `1` |
| `NEXT_PUBLIC_APP_URL` | `https://vekaraofficial.onrender.com` |
| `SUPABASE_URL` | Demo Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_URL` | Same demo Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Demo project's public publishable key |
| `CHAT_ENABLED` | `false` |
| `TRUSTED_PROXY_HEADERS` | `false` |

Do not configure Supabase service/secret keys, Cashfree, Twilio, SendGrid, SMTP, or other live provider credentials for this browse-only staging service. Do not put credentials in Git.

## Verify

Wait for Render to report **Live**, then check `/`, `/shop/all`, and `/api/health/live`. The health endpoint should return the standard API envelope with `status: "live"`. `/robots.txt` should disallow indexing. `/checkout` should redirect to `/demo`, and `POST /api/checkout` should return `DEMO_ACTION_DISABLED`. The banner should identify the noncommercial preview.

Render Free spins down after inactivity; the first request after that can take about a minute. The service's filesystem is ephemeral, so persistent data lives in Supabase. Migrations must be applied to the demo Supabase project separately, following the database release procedure.

## Feature readiness on the free staging service

- Catalog pages, product details, and public health checks are available. Public catalog changes use Supabase Realtime where the demo database publication and policies permit it.
- Account creation, login, password reset, admin pages, cart changes, checkout, orders, and the AI chatbot are intentionally blocked by `VEKARA_DEMO_MODE=1`. The existing Render service is not an end-to-end test environment for those flows.
- Authenticated order tracking and the admin chat dashboard refresh their data every 10 and 15 seconds respectively when the tab is visible and online. This is a fallback for the current `/api/realtime/token` endpoint, which returns `enabled: false`; it is not a live Supabase subscription.
- To test full user journeys, use a separate private test environment with a disposable Supabase project, a working email provider, and provider sandbox credentials. Never disable the demo guard on this public service just to run a test. Use test identities and test payments only.
- Before considering a commercial launch, complete `docs/PRODUCTION_CHECKLIST.md`, including the open admin MFA finding, database migration/RLS checks, provider callback tests, outbox delivery, backup and restore, and a separate production hosting plan. Render Free is a staging choice and is not a production sign-off.

The [Render Free plan](https://render.com/docs/free), [Next.js deployment guide](https://render.com/docs/deploy-nextjs-app), [monorepo guide](https://render.com/docs/monorepo-support), and [health check guide](https://render.com/docs/health-checks) describe the platform behavior.

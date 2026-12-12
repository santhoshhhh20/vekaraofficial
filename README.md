# VEKARA

VEKARA is an ecommerce application with a Next.js storefront and server routes backed by Supabase. Prices and totals are stored and calculated as integer paise.

## Project layout

| Folder | Purpose |
| --- | --- |
| [`frontend/`](frontend/) | Next.js pages, components, route handlers, services, repositories, tests, and Cloudflare Workers build configuration. Next.js server routes remain here because they deploy with the web app. |
| [`backend/`](backend/) | Supabase SQL migrations, Edge Functions, seed data, and database tests. |
| [`docs/`](docs/) | Architecture, security findings, and deployment runbooks. |
| [`infra/`](infra/) | Legacy load balancer configuration. |

## Run locally

1. Install Node.js 22.12+ and pnpm 11.25+. Start Docker Desktop if you need the local Supabase database.
2. Install the web dependencies:

   ```powershell
   cd frontend
   pnpm install --frozen-lockfile
   ```

3. In a second terminal, start and seed the **local** database:

   ```powershell
   cd backend
   pnpm db:start
   pnpm db:reset
   ```

   `db:reset` deletes the local test database. Do not run a reset against a hosted project.

4. Copy `frontend/.env.example` to `frontend/.env.local` and set the local Supabase URL and keys. Keep real secrets out of Git. Then start the app from `frontend/`:

   ```powershell
   pnpm dev
   ```

5. Open `http://localhost:3000`.

## Checks

Run from `frontend/`:

```powershell
pnpm lint
pnpm typecheck
pnpm test:unit
pnpm build
pnpm build:vinext
```

Run from `backend/` after starting local Supabase:

```powershell
pnpm test:db
pnpm db:lint
```

## Deployment status

The Cloudflare Workers Free build is an **experimental candidate**, not a live release. See the [Workers assessment](docs/CLOUDFLARE-WORKERS.md) for the tested routes, free tier limits, and remaining work. The earlier [Railway deployment runbook](docs/DEPLOYMENT.md) describes the existing Node deployment path; its commands predate this folder split and must be run from the relevant `frontend/` or `backend/` directory.

Do not enable live payments until the [security findings](docs/security/audit-report.md), provider sandbox checks, and [production checklist](docs/PRODUCTION_CHECKLIST.md) are closed. Apply hosted database changes only through reviewed migrations.

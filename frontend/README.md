# VEKARA frontend

Next.js storefront, admin UI, and server routes. Route handlers call module services, and repositories access Supabase. The Cloudflare Workers candidate uses `vite.config.ts` and `cloudflare.config.ts`.

```powershell
pnpm install --frozen-lockfile
pnpm dev
pnpm lint
pnpm typecheck
pnpm test:unit
pnpm build:vinext
```

Copy `.env.example` to the ignored `.env.local` for local development. Use an ignored `.dev.vars` for local Worker secrets. See [the root README](../README.md) and [Workers assessment](../docs/CLOUDFLARE-WORKERS.md).

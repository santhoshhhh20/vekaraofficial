# VEKARA backend

Supabase PostgreSQL migrations, Storage policies, Edge Functions, seed data, and pgTAP tests live in `supabase/`.

With Docker Desktop running, use these commands from this folder:

```powershell
pnpm db:start
pnpm db:reset
pnpm test:db
pnpm db:lint
pnpm db:stop
```

`db:reset` clears the disposable **local** database. Hosted schema changes go through reviewed files in `supabase/migrations/`. Do not put database credentials or access tokens in this folder.

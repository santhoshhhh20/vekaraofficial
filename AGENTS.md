# Agent rules

- The Next.js application is in `frontend/`; the Supabase project is in `backend/supabase/`. Run their commands from those directories.

- Use kebab-case file names, PascalCase React components, and snake_case database columns.
- All database changes go through migrations only.
- Money is always stored and computed as integer paise.
- Never put secrets in code or commit real secrets.
- Server-only modules must never be imported by client components.
- Every route returns the API envelope from `lib/api`.
- Every feature's pure logic needs unit tests.
- Business events are written to the outbox in the same transaction as the state change; never send notifications inline.
- UI calls a Route Handler or Server Action, which calls a module service, which calls a repository. Only repositories access Supabase tables.
- A module never queries another module's tables; call its exported service function.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `frontend/node_modules/next/dist/docs/` before writing Next.js code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

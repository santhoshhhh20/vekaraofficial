# VEKARA Vercel preview

This deployment is a **noncommercial, browse-only demo** on Vercel Hobby. It must not be used to take orders or collect live payments. Vercel's [Hobby terms](https://vercel.com/docs/plans/hobby) restrict the plan to personal, noncommercial use.

## Why the current URL returns 404

On 12 December 2026, the Vercel project `vekaraofficial` showed a ready production deployment from `main` at the repository's `Initial commit`. That commit contains only a placeholder README. Vercel therefore has no Next.js app to serve at `https://vekaraofficial.vercel.app/`; the response is Vercel's platform `NOT_FOUND`, before application code runs. The app is on the `production-deployment` branch under `frontend/`.

## Vercel project settings

In the existing `vekaraofficial` project:

1. Set **Framework Preset** to **Next.js**.
2. Set **Root Directory** to `frontend` in **Settings → Build and Deployment**, then save. Leave the default Next.js build and output commands. The frontend has its own `package.json` and `pnpm-lock.yaml`.
3. Set **Node.js Version** to 22.
4. For this demo only, set **Production → Branch Tracking** to `production-deployment`. This lets the `vekaraofficial.vercel.app` domain use the reviewed application branch without merging unfinished release work into `main`.
5. In **Environment Variables**, set `NEXT_PUBLIC_APP_URL` to `https://vekaraofficial.vercel.app`, `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_URL` to the *demo* Supabase project URL, and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` to its public publishable key. Use a separate demo database containing no real customer data. Never commit any private database key.
6. Leave `CASHFREE_APP_ID`, `CASHFREE_SECRET_KEY`, `CASHFREE_WEBHOOK_SECRET`, and live notification credentials unset. This repository's Vercel demo guard blocks cart changes, checkout, payment, order changes, accounts, and admin routes even if a provider credential is later added by mistake. The header's cart and guest wishlist reads return empty API envelopes so browsing does not produce background errors.
7. In **Deployments**, create a deployment from the `production-deployment` Git reference after the settings are saved. Watch its build log and confirm the deployment is Ready.
8. Verify `/`, `/shop/all`, and `/api/health/live` return 200, `/robots.txt` disallows crawling, `/checkout` and `/cart` redirect to `/demo`, and `POST /api/checkout` returns the API envelope with `DEMO_ACTION_DISABLED`. Confirm the banner states that accounts and payments are unavailable, and the browser console has no failed cart or wishlist requests.

Vercel documents [Root Directory](https://vercel.com/docs/builds/configure-a-build#root-directory) and [production branch tracking](https://vercel.com/docs/git#production-branch) in its project settings. A settings change applies on the next deployment.

## Release boundary

This Vercel demo is separate from a commercial launch. Keep the unresolved items in [the security audit](security/audit-report.md) and [production checklist](PRODUCTION_CHECKLIST.md) open. A live ecommerce deployment needs a host and plan that permit commercial use, and must pass the payment, database, and security release gates.

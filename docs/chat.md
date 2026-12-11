# Vekara AI Chat Assistant (`docs/chat.md`)

## 1. Architecture Overview

The Vekara storefront assistant is an additive module grounded strictly in Vekara catalog, category, brand, policy, FAQ, and store-setting facts.

```
Browser (components/chat/ChatWidget.tsx -> lazy ChatPanel.tsx)
  -> GET  /api/chat/status   (enabled flag, WhatsApp link, welcome, disclosure)
  -> GET  /api/chat/history  (last 30 masked messages for current cookie session)
  -> POST /api/chat          (SSE stream: token | handoff | done | error)
  -> POST /api/chat/clear    (deletes session messages, preserves rate-limit session row)
```

Server pipeline (`modules/chat/service.ts`):
1. Origin allowlist check (`hasValidSameOrigin`) and feature-flag check (`CHAT_ENABLED && Boolean(ADAPTION_API_KEY) && site_settings.chat_enabled`).
2. Strict Zod input validation (`{ message }` up to 500 characters) and control-character/PII masking (`modules/chat/guard.ts`).
3. Session cookie (`vk_chat_sid`, 32 random bytes base64url, `httpOnly`, `SameSite=Lax`, 30-day max age) hashed via SHA-256 into `public.chat_sessions`.
4. Fixed-window atomic rate limiting (`public.chat_rate_hit`: IP/min, session/min, session/hour) and daily AI cap (`public.chat_budget_consume`).
5. Deterministic zero-cost local rules (`modules/chat/greetings.ts`, `modules/chat/routing.ts`).
6. Grounded plain-text `CONTEXT` construction (`modules/chat/knowledge.ts`) capped under ~6000 tokens.
7. Direct Adaption REST call (`modules/chat/aiClient.ts`) using `AbortController` timeout (`CHAT_AI_TIMEOUT_MS`).
8. Output sanitization (`modules/chat/output.ts`), `[[HANDOFF:reason]]` parsing (`modules/chat/escalation.ts`), masked persistence, daily token accounting, and SSE streaming.

## 2. Verified Adaption API Interface & Model Identifier

Verified live against `https://api.prod.adaptionlabs.ai/api/v1/responses`:

- **Transport**: Direct HTTPS REST `POST https://api.prod.adaptionlabs.ai/api/v1/responses` using Next.js server-side `fetch` with `Authorization: Bearer $ADAPTION_API_KEY`. Adaption's primary native package (`adaption`) is Python-only; the REST endpoint follows OpenAI Responses compatibility directly, so the optional Python sidecar (`services/chat-ai/`) is skipped.
- **Model identifier**: Confirmed directly as `deepseek-v4-flash` via `ADAPTION_MODEL=deepseek-v4-flash`.
- **System instructions**: Supported natively via the top-level `instructions` JSON parameter.
- **Multi-turn input**: Supported natively via `input: [{ role: "user" | "assistant", content: string }]` (capped at the last 8 turns plus the current masked customer message).
- **Token usage & timeouts**: Responses return `usage.input_tokens` and `usage.output_tokens`. `modules/chat/aiClient.ts` enforces `CHAT_AI_TIMEOUT_MS` (default `15000` ms) and aborts immediately if the browser disconnects.
- **Simulated streaming**: Although Adaption supports `stream: true`, `deepseek-v4-flash` emits `response.reasoning_text.delta` frames before `response.output_text.delta`. Calling the REST endpoint with `stream: false` and simulating SSE token delivery (`3–6` words every `25–35` ms, or instant under `prefers-reduced-motion`) ensures reasoning text is excluded, exact token counts are recorded, and `output.ts` / `[[HANDOFF:...]]` safety checks run before any chunk reaches the visitor. Because safety validation runs first, the first token waits for the complete Adaption response.

## 3. Grounding Knowledge Sources & FAQ Authoring

`modules/chat/knowledge.ts` reads exclusively through existing module services and files:
- Store settings via `getSiteSettingValues` + `buildStorefrontSettings` (store name, address, phones, email, store hours when set, return window, delivery window, shipping rules, payment options).
- Active categories from `getActiveCategories()` grouped by `CATEGORY_GROUPS` (`lib/brand/navigation.ts`).
- Active brand names from `getActiveBrands()`.
- Policy excerpts from `app/(store)/policies/[slug]/page.tsx` / policy terms (shipping and returns, trimmed to 2000 characters each).
- Live top 5 active matching catalog products from `searchCatalogProducts(query, 5)`.
- Up to 40 active rows from `public.chat_faq` scored by keyword overlap.

### Writing FAQ Answers in Admin (`/admin/chat`)
Keep each FAQ question concise (3–200 chars), write plain-text factual answers (3–1200 chars without markdown headings or tables), and add comma-separated search keywords (e.g. `tailoring, sleeve, fitting, dhali road`). Only `is_active = true` rows are included in `CONTEXT`.

## 4. Vendor, Cross-Border Processing & Privacy Compliance

- Message text (already PII-masked for phones, emails, and 13–19 digit card numbers) is transmitted server-side to Adaption Labs (`https://api.prod.adaptionlabs.ai`), which routes inference to `deepseek-v4-flash`.
- Review Adaption Labs' current Terms / Privacy Policy (`support@adaptionlabs.ai`) and DeepSeek's current terms prior to production launch. Note that DeepSeek-hosted services have historically processed data in China unless served via dedicated regional infrastructure; confirm current sub-processor locations with Adaption Labs and update Vekara's Privacy Policy to disclose cross-border AI processing under India's Digital Personal Data Protection Act, 2023 (DPDPA) before enabling persistent chat logs in production.
- **Retention**:
  - Visitors can erase their session conversation anytime via **Clear chat** (`POST /api/chat/clear`).
  - `chat_sessions` (and cascading `chat_messages`) expire after 30 days and are pruned daily at `03:00` via `pg_cron` (`chat-retention`), along with `chat_usage_daily` rows older than 90 days. `chat_rate_limits` buckets are purged every 10 minutes (`chat-rate-cleanup`).

## 5. How to Disable AI Chat

Stricter setting wins across all layers:
1. **Environment master switch**: Set `CHAT_ENABLED=false` (or unset `ADAPTION_API_KEY`) in server environment variables.
2. **Admin dashboard toggle**: Open **Admin → Settings → AI Chat** (or `/admin/chat`) and uncheck **Enable AI Chat Assistant**.
When disabled, the storefront hides the `"Ask Vekara"` launcher and shows only the direct WhatsApp button.

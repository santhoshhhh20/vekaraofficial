import fs from 'node:fs';
const walk = (dir) => fs.existsSync(dir) ? fs.readdirSync(dir, {withFileTypes:true}).flatMap(e => e.isDirectory() ? walk(`${dir}/${e.name}`) : [`${dir}/${e.name}`]) : [];
const read = p => fs.readFileSync(p, 'utf8');
const cell = v => String(v).replaceAll('|', '\\|').replace(/\r?\n/g, ' ');
const routes = walk('app').filter(p=>p.endsWith('/route.ts'));
let md = '# Security inventory\n\nGenerated from repository source, 2026-12-09. Static inventory is not evidence of deployed state. Database items are migration declarations, including superseded definitions; staging catalog comparison remains required. “Not visible” requires transitive service review. No secret values are recorded.\n\n## Routes\n\n| Method | Path / source | Authentication | Role | Input validation | Rate limit | Envelope helper |\n|---|---|---|---|---|---|---|\n';
for (const p of routes) {
 const s=read(p); const methods=[...s.matchAll(/export\s+(?:async\s+)?function\s+(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\b/g)].map(m=>m[1]);
 const auth = /requireAdminContext/.test(s)?'requireAdminContext':/requireCustomerContext/.test(s)?'requireCustomerContext':/getAuthContext/.test(s)?'Optional session':/signature/i.test(s)?'Provider signature':/CRON_SECRET|authorization/i.test(s)?'Shared credential (review)': 'Not visible in handler';
 const schemas=[...new Set([...s.matchAll(/(\w+)\.safeParse\(/g)].map(m=>m[1]))].join(', ') || (/z\./.test(s)?'Inline Zod':'None visible');
 const limits=[...s.matchAll(/isRateLimited\(([^\n]+)/g)].map(m=>m[1]).join('; ') || (/rateLimit|RateLimit/.test(s)?'Delegated':'None visible');
 md+=`| ${methods.join(', ')} | /${p.replace(/^app\//,'').replace(/\/route.ts$/,'')} (${p}) | ${auth} | ${/requireAdmin/.test(s)?'admin (MFA gap B-01)':'Customer / public; see auth'} | ${schemas} | ${cell(limits)} | ${/apiSuccess|apiError/.test(s)?'lib/api':'Non-JSON redirect / inspect'} |\n`;
}
md+='\n## Server actions\n\n| Action / source | Auth / role | Input schema | Rate limit | Envelope |\n|---|---|---|---|---|\n';
for(const p of walk('app').filter(p=>/\.tsx?$/.test(p))){ const s=read(p); if(!/^["']use server["']/.test(s))continue;
 for(const m of s.matchAll(/export async function (\w+)\([^]*?(?=\nexport |$)/g)) md+=`| ${m[1]} (${p}) | ${/requireAdminContext/.test(m[0])?'Admin context':/requireAdminIdentityContext/.test(m[0])?'Admin identity only':'Delegated: review caller chain'} | ${/safeParse|\.parse/.test(m[0])?'Zod':'None directly / delegated'} | None directly | ${/ok:/.test(m[0])?'Action result (not API envelope)':'Raw return / throws'} |\n`;
}
md+='\n## Database declarations\n\n| Kind | Name | Migration source |\n|---|---|---|\n';
for(const p of walk('../backend/supabase/migrations').filter(p=>p.endsWith('.sql'))){const s=read(p);for(const m of s.matchAll(/create\s+(?:or\s+replace\s+)?(table|view|function)\s+(?:if\s+not\s+exists\s+)?([\w.]+)/gi))md+=`| ${m[1]} | ${m[2]} | ${p} |\n`;
 for(const m of s.matchAll(/(?:cron\.schedule|alter publication|insert into storage\.buckets)[^;]+/gi))md+=`| Schedule / publication / storage | ${cell(m[0]).slice(0,1500)} | ${p} |\n`;
}
md+='\n## Environment names\n\n| Variable | Classification | Referencing files |\n|---|---|---|\n';
const vars=new Map();for(const p of [...walk('app'),...walk('lib'),...walk('modules'),...walk('../infra'),...walk('../.github'),'next.config.ts','proxy.ts','.env.example']){if(!/\.(?:tsx?|mjs|cjs|ya?ml|example)$/.test(p))continue;const s=read(p);for(const m of s.matchAll(/(?:process\.env\.|env\.)([A-Z][A-Z0-9_]+)|^([A-Z][A-Z0-9_]+)=/gm)){const n=m[1]||m[2];vars.set(n,[...(vars.get(n)||[]),p]);}}
// Include configured names only; never emit values.
if(fs.existsSync('.env.local'))for(const m of read('.env.local').matchAll(/^([A-Z][A-Z0-9_]+)=/gm))vars.set(m[1],[...(vars.get(m[1])||[]),'.env.local (name only)']);
for(const [n,ps] of [...vars].sort())md+=`| ${n} | ${n.startsWith('NEXT_PUBLIC_')?'Public':'Server / build only'} | ${[...new Set(ps)].join(', ')} |\n`;
md+='\n## Integrations and callbacks\n\nCredentials are referenced by environment name in lib/env.ts and supplied by the deployment secret manager or local .env.local; deployed custody is unverified.\n\n| Integration | Credential names | Boundary / callback |\n|---|---|---|\n| Supabase | SUPABASE_SECRET_KEY, SUPABASE_SERVICE_ROLE_KEY, public publishable/anon key | lib/supabase; public catalog plus privileged repositories |\n| Cashfree | CASHFREE_APP_ID, CASHFREE_SECRET_KEY, CASHFREE_WEBHOOK_SECRET | /api/webhooks/cashfree; hosted checkout |\n| Twilio | TWILIO_AUTH_TOKEN, TWILIO_ACCOUNT_SID | /api/webhooks/twilio/status; inbound STOP route absent |\n| Email | SENDGRID_API_KEY, SMTP_PASS | lib/email; Resend absent |\n| Google Sheets | GOOGLE_SERVICE_ACCOUNT_JSON | notifications service; GOOGLE_SHEET_ID |\n| Google Places | GOOGLE_PLACES_API_KEY | reviews service |\n| Adaption | ADAPTION_API_KEY | modules/chat/aiClient.ts |\n| Sentry | SENTRY_DSN | instrumentation.ts |\n| Outbox worker | CRON_SECRET | /api/internal/notifications/deliver; Supabase edge function |\n| Redis | REDIS_URL | optional shared cache |\n| Python sidecar | No implementation found | Not applicable in checked source |\n';
fs.mkdirSync('../docs/security',{recursive:true});fs.writeFileSync('../docs/security/inventory.md',md);
console.log(`Inventoried ${routes.length} route files; no tests or network requests performed.`);

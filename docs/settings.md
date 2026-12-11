# Storefront settings

These keys are edited from **Admin → Brand and store settings** and stored in the existing `site_settings` table. The category hierarchy is edited from **Admin → Manage categories**. No schema changes are needed. The category navigation is built from active category rows and their parent links.

| Key | Format | Storefront use |
| --- | --- | --- |
| `brand_name` | Text | Page title, structured data and contact details. |
| `brand_tagline` | Text | Home metadata and brand description. |
| `brand_values` | JSON string array | Home values pills. The supplied six values are the fallback. |
| `store_address` | Text | Home visit section, footer and contact page. |
| `store_map_url` | HTTPS Google Maps URL | Directions links; other hosts are ignored. |
| `store_hours` | Text | Displayed only when non-empty. |
| `store_phone_primary`, `store_phone_secondary` | E.164 text | Footer, contact and home links using `tel:`. |
| `store_email` | Email text | Footer and contact `mailto:` links. |
| `whatsapp_number` | Country code and digits | Click-to-chat link. The number is confirmed with the owner before launch. |
| `whatsapp_default_message` | Text | URL-encoded prefilled message for WhatsApp links. |
| `instagram_url` | Handle or HTTPS Instagram URL | Instagram links are hidden when blank or invalid. |
| `featured_category_slugs` | JSON string array | Up to eight home category tiles, in the order listed. |
| `category_images` | JSON object: slug → public Supabase Storage URL | Optional category tile imagery. Without a matching URL, the tile uses the navy emblem placeholder. |
| `hero_fallback_headline` | Text | Shown when there are no active offer banners. Confirm the wording with the owner before launch. |
| `chat_enabled` | Boolean (`true` / `false`) | Enables or disables the storefront AI chat assistant (combined with server `CHAT_ENABLED`). |
| `chat_ai_daily_cap` | Integer | Maximum daily AI model calls per IST calendar day before falling back to WhatsApp. |
| `chat_session_per_minute`, `chat_session_per_hour` | Integer | Per-session sliding window rate limits for incoming chat messages. |
| `chat_session_message_cap` | Integer | Maximum user messages permitted in a single session before handing off to WhatsApp. |
| `chat_ip_per_minute` | Integer | Per-IP (hashed) fixed-window rate limit per minute. |
| `chat_ai_welcome` | Text | Local welcome reply shown on chat open and greetings. |
| `chat_disclosure` | Text | AI disclosure notice displayed directly under the chat header. |

The seed includes the address, phone numbers, email, WhatsApp number and headline supplied by the owner. Confirm the WhatsApp number and email spelling, and approve the hero headline before launch. Store hours and Instagram remain blank until supplied. Category images are deliberately unset; upload approved images to public Supabase Storage and add their URLs under `category_images` in Site Settings.

## Navigation and categories

`lib/brand/navigation.ts` defines the default top-level group order: Apparel, Dry Fit, Footwear, Accessories. Category names and slugs come from the database; child rows are displayed beneath their active parent. New categories can be added or regrouped from **Admin → Manage categories**. The repeatable `supabase/seed/seed.sql` contains the owner's starting list and uses no review, rating or statistic data.

## Social and review links

The WhatsApp button uses `https://wa.me/<digits>?text=<encoded message>`. Instagram links use `instagram_url` only; no account is assumed. Google review responses continue to use `no-store` because Google Places policies restrict storage of review content. The `google_reviews_fallback` setting should contain only owner-provided content Vekara has permission to publish.

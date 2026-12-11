# Vekara storefront brand refresh

## Scope and decisions

- Kept the existing App Router pages, module services, API envelope, database schema, migrations, RLS, catalog pricing, checkout flow, inventory and sizing calculations.
- Replaced the prior neutral/peach editorial treatment with Vekara Midnight Indigo `#282B4A`, Vanilla Cream `#EEEBD4`, Burgundy `#6D001A`, black and white. Outfit is used because no Noir Pro webfont license or files were supplied.
- The owner's supplied seven-stripe emblem reference is recreated as a vector through `BrandMark`, with the “Vekara — Creator of Fashion —” lockup.
- Category grouping is configuration for the four supplied parent groups; category names, slugs and child links are read from active database category rows. The seeded list is data, not component markup.
- Category images are not a column in the existing schema. Optional approved images are mapped by slug in the existing `site_settings.category_images` row. Missing imagery uses the navy emblem tile, not a product or stock photo.
- Store details are sourced from existing `site_settings` via module services. Contact hours and Instagram stay hidden when blank. The supplied WhatsApp number, email spelling and headline require owner confirmation before launch.
- The category list contains 22 leaf categories grouped under four parent categories (26 rows total), following the owner's names and group structure even though the brief's completion line separately says “23 categories.”

## Main files

- `components/brand/brand-mark.tsx`, `brand-lockup.tsx`, `stripe-divider.tsx`, `brand-values.tsx` — emblem, lockup, seven-stripe divider, values strip.
- `lib/brand/colors.ts`, `navigation.ts`, `store-details.ts`, `storefront-settings.ts` — design values, grouping and safe settings parsing.
- `content/our-story.ts`, `app/(store)/our-story/page.tsx` — owner-supplied copy and story presentation.
- `app/(store)/contact/page.tsx`, `app/(store)/page.tsx` — showroom contact and brand-led home sections with ClothingStore JSON-LD.
- `components/store/storefront-header.tsx`, `storefront-footer.tsx`, `whatsapp-float.tsx` — desktop category mega menu, mobile accordion drawer, contact/social footer and chat CTA.
- `components/admin/brand-settings-panel.tsx`, `category-editor.tsx`, `app/(admin)/admin/categories/page.tsx` — edit settings and category rows through existing protected server actions.
- `supabase/seed/seed.sql` — repeatable category and setting data only; no migrations/schema changes.
- `app/icon.svg`, `app/opengraph-image.tsx`, `app/twitter-image.tsx`, `app/layout.tsx` — emblem favicon and navy/white social previews.
- `docs/brand.md`, `docs/settings.md` — brand and admin setting notes.
- `docs/screens/home-{375,768,1280,1440}.png` — captured storefront views at the requested widths.

## Responsive shopping refinement

- Reordered the homepage so shoppers reach category links immediately after the hero, with the values strip, newest products and available brands following.
- Added a compact factual announcement row with India-wide delivery, secure checkout, and WhatsApp help when configured.
- Refined shared typography, button, form, card, filter, product-detail and checkout surfaces for consistent behavior from mobile through desktop. Existing data and commerce services remain the source of catalog, stock, prices and checkout behavior.
- Created an editable responsive storefront reference in Canva using the Vekara brand kit and palette: [Vekara ecommerce storefront website](https://www.canva.com/d/QpJQ5TRvMjN-Nya).
- Figma was listed as installed but its MCP tools were not exposed in this session, so no Figma document was created or edited.

## Verification

`pnpm lint`, `pnpm typecheck`, `pnpm test:unit`, `pnpm build`, responsive Playwright checks and axe scans cover the updated storefront pages. A configured Supabase project is required for the browser checks to render live categories and products.

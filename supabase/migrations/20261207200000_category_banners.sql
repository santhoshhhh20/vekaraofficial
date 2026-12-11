-- Add per-category banner slides to public.banners cleanly without disturbing homepage banners (category_slug is null).
alter table public.banners
  add column if not exists category_slug text;

create index if not exists banners_category_active_pos_idx
  on public.banners (category_slug, is_active, position);

-- Seed 2 initial active campaign slides per category so every category page displays a live banner slider immediately,
-- editable/replaceable/deletable anytime in Admin -> Banners.
with seeded(category_slug, position, title, subtitle, image_desktop_url, cta_text, cta_url) as (
  values
    ('all', 0, 'Curated Menswear', 'Tailored shirts, cotton trousers, and modern wardrobe staples across 27 labels.', 'https://kyrkyhrawqhrxkfzsnae.supabase.co/storage/v1/object/public/banners/editorial/hero-editorial-1-desktop.webp', 'Shop All', '/shop/all?sort=newest'),
    ('all', 1, 'New Season Arrivals', 'Precision cuts crafted for Indian weather and showroom-matched sizing.', 'https://kyrkyhrawqhrxkfzsnae.supabase.co/storage/v1/object/public/banners/editorial/hero-editorial-2-desktop.webp', 'Find My Size', '/size-finder'),

    ('shirts', 0, 'Shirts Collection', 'Crisp Oxfords, breathable linens, and tailored formal weaves.', 'https://kyrkyhrawqhrxkfzsnae.supabase.co/storage/v1/object/public/product-images/studio/shirts-white-main.webp', 'Explore Shirts', '/category/shirts?sort=newest'),
    ('shirts', 1, 'Office to Weekend', 'Clean collar construction across Raymond, Louis Philippe, Rare Rabbit, and Snitch.', 'https://kyrkyhrawqhrxkfzsnae.supabase.co/storage/v1/object/public/banners/editorial/hero-editorial-1-desktop.webp', 'Find My Size', '/size-finder'),

    ('pants', 0, 'Trousers & Pants', 'Structured cottons, linen drapes, and tapered denims built to hold their line.', 'https://kyrkyhrawqhrxkfzsnae.supabase.co/storage/v1/object/public/product-images/studio/pants-navy-main.webp', 'Shop Pants', '/category/pants?sort=newest'),
    ('pants', 1, 'Tailored Waist Fits', 'Matched waist and inseam sizing verified across multibrand cuts.', 'https://kyrkyhrawqhrxkfzsnae.supabase.co/storage/v1/object/public/product-images/studio/pants-sand-main.webp', 'Size Analyser', '/size-finder'),

    ('t-shirts', 0, 'T-Shirts Edit', 'Heavyweight combed cotton crews, polos, and relaxed weekend essentials.', 'https://kyrkyhrawqhrxkfzsnae.supabase.co/storage/v1/object/public/product-images/studio/tshirts-navy-main.webp', 'Shop T-Shirts', '/category/t-shirts?sort=newest'),
    ('t-shirts', 1, 'Everyday Jersey', 'Soft-touch knit fabrics from Snitch, H&M, Jack & Jones, and WROGN.', 'https://kyrkyhrawqhrxkfzsnae.supabase.co/storage/v1/object/public/banners/editorial/hero-editorial-2-desktop.webp', 'Check Fit', '/size-finder'),

    ('cotton-pants', 0, 'Cotton Pants', 'High-twist breathable cotton chinos built for comfort and sharp taper.', 'https://kyrkyhrawqhrxkfzsnae.supabase.co/storage/v1/object/public/product-images/studio/pants-sand-main.webp', 'Shop Cotton Pants', '/category/cotton-pants?sort=newest'),
    ('cotton-pants', 1, 'Showroom Classics', 'Pre-washed cotton twill with zero sheer weave and clean drape.', 'https://kyrkyhrawqhrxkfzsnae.supabase.co/storage/v1/object/public/product-images/studio/pants-olive-main.webp', 'Size Analyser', '/size-finder'),

    ('apparel', 0, 'Apparel Edit', 'Shirts, trousers, layers, and knitwear curated at our Udumalpet showroom.', 'https://kyrkyhrawqhrxkfzsnae.supabase.co/storage/v1/object/public/banners/editorial/hero-editorial-1-desktop.webp', 'Shop Apparel', '/category/apparel?sort=newest'),
    ('apparel', 1, 'Tailored Layers', 'Blazers, overshirts, and crisp cotton separates for every occasion.', 'https://kyrkyhrawqhrxkfzsnae.supabase.co/storage/v1/object/public/product-images/studio/blazers-navy-main.webp', 'Find My Size', '/size-finder'),

    ('dry-fit', 0, 'Dry Fit Performance', 'Moisture-wicking 4-way stretch silhouettes built for active movement.', 'https://kyrkyhrawqhrxkfzsnae.supabase.co/storage/v1/object/public/product-images/studio/dryfit-burgundy-main.webp', 'Shop Dry Fit', '/category/dry-fit?sort=newest'),
    ('dry-fit', 1, 'Active Comfort', 'Lightweight technical knits engineered to stay cool through long hours.', 'https://kyrkyhrawqhrxkfzsnae.supabase.co/storage/v1/object/public/product-images/studio/tshirts-navy-main.webp', 'Check Sizes', '/size-finder'),

    ('dry-fit-t-shirts', 0, 'Dry Fit T-Shirts', 'Breathable performance tees with sleek athletic seams.', 'https://kyrkyhrawqhrxkfzsnae.supabase.co/storage/v1/object/public/product-images/studio/dryfit-burgundy-main.webp', 'Shop Dry Fit Tees', '/category/dry-fit-t-shirts?sort=newest'),
    ('dry-fit-t-shirts', 1, 'All-Day Stretch', 'Quick-dry fabrics tested for gym, travel, and daily rotation.', 'https://kyrkyhrawqhrxkfzsnae.supabase.co/storage/v1/object/public/product-images/studio/tshirts-navy-main.webp', 'Find My Size', '/size-finder'),

    ('jeans', 0, 'Denim & Jeans', 'Tapered indigo, washed charcoal, and structured stretch denims.', 'https://kyrkyhrawqhrxkfzsnae.supabase.co/storage/v1/object/public/product-images/studio/jeans-indigo-main.webp', 'Shop Jeans', '/category/jeans?sort=newest'),
    ('jeans', 1, 'Clean Selvedge & Wash', 'Curated cuts across Pepe Jeans, Spykar, Mufti, and Flying Machine.', 'https://kyrkyhrawqhrxkfzsnae.supabase.co/storage/v1/object/public/banners/editorial/hero-editorial-2-desktop.webp', 'Find My Size', '/size-finder'),

    ('footwear', 0, 'Footwear Edit', 'Minimal court sneakers, boots, and daily leather silhouettes.', 'https://kyrkyhrawqhrxkfzsnae.supabase.co/storage/v1/object/public/product-images/studio/shoes-cream-main.webp', 'Shop Footwear', '/category/footwear?sort=newest'),
    ('footwear', 1, 'Built for Stride', 'Cushioned soles paired effortlessly with denim and cotton trousers.', 'https://kyrkyhrawqhrxkfzsnae.supabase.co/storage/v1/object/public/banners/editorial/hero-editorial-1-desktop.webp', 'Explore Shoes', '/category/shoes'),

    ('shoes', 0, 'Menswear Shoes', 'Refined cream sneakers, Chelsea silhouettes, and smart-casual pairs.', 'https://kyrkyhrawqhrxkfzsnae.supabase.co/storage/v1/object/public/product-images/studio/shoes-cream-main.webp', 'Shop Shoes', '/category/shoes?sort=newest'),
    ('shoes', 1, 'Clean Leather Finish', 'Versatile footwear built to complement tailored and weekend looks.', 'https://kyrkyhrawqhrxkfzsnae.supabase.co/storage/v1/object/public/banners/editorial/hero-editorial-2-desktop.webp', 'All Footwear', '/category/footwear'),

    ('accessories', 0, 'Watches & Accessories', 'Minimal timepieces, leather wallets, silk ties, and combed cotton socks.', 'https://kyrkyhrawqhrxkfzsnae.supabase.co/storage/v1/object/public/product-images/studio/watches-indigo-main.webp', 'Shop Accessories', '/category/accessories?sort=newest'),
    ('accessories', 1, 'Finishing Details', 'Crafted accents designed to elevate formal and weekend ensembles.', 'https://kyrkyhrawqhrxkfzsnae.supabase.co/storage/v1/object/public/product-images/studio/watches-obsidian-main.webp', 'Explore Watches', '/category/watches'),

    ('blazers', 0, 'Blazers & Tailoring', 'Structured navy and charcoal jackets for weddings and formal evenings.', 'https://kyrkyhrawqhrxkfzsnae.supabase.co/storage/v1/object/public/product-images/studio/blazers-navy-main.webp', 'Shop Blazers', '/category/blazers?sort=newest'),
    ('blazers', 1, 'Showroom Precision', 'Clean shoulder drape across Raymond, Park Avenue, and Blackberrys.', 'https://kyrkyhrawqhrxkfzsnae.supabase.co/storage/v1/object/public/banners/editorial/hero-editorial-1-desktop.webp', 'Find My Size', '/size-finder'),

    ('jackets', 0, 'Jackets & Outerwear', 'Utility overshirts, olive field silhouettes, and lightweight layering pieces.', 'https://kyrkyhrawqhrxkfzsnae.supabase.co/storage/v1/object/public/product-images/studio/jackets-olive-main.webp', 'Shop Jackets', '/category/jackets?sort=newest'),
    ('jackets', 1, 'Effortless Layering', 'Designed to layer cleanly over crisp tees and button-downs.', 'https://kyrkyhrawqhrxkfzsnae.supabase.co/storage/v1/object/public/product-images/studio/hoodies-charcoal-main.webp', 'Size Analyser', '/size-finder'),

    ('hoodies', 0, 'Hoodies Edit', 'Heavyweight fleece pullovers with structured hoods and clean cuffs.', 'https://kyrkyhrawqhrxkfzsnae.supabase.co/storage/v1/object/public/product-images/studio/hoodies-charcoal-main.webp', 'Shop Hoodies', '/category/hoodies?sort=newest'),
    ('hoodies', 1, 'Soft Fleece Craft', 'Relaxed silhouettes built for travel and evening comfort.', 'https://kyrkyhrawqhrxkfzsnae.supabase.co/storage/v1/object/public/product-images/studio/hoodies-slate-main.webp', 'Check Fit', '/size-finder'),

    ('sweatshirts', 0, 'Sweatshirts Edit', 'Brushed French terry crewnecks with clean tonal ribbing.', 'https://kyrkyhrawqhrxkfzsnae.supabase.co/storage/v1/object/public/product-images/studio/hoodies-slate-main.webp', 'Shop Sweatshirts', '/category/sweatshirts?sort=newest'),
    ('sweatshirts', 1, 'Layered Warmth', 'Balanced midweight knits across casual menswear labels.', 'https://kyrkyhrawqhrxkfzsnae.supabase.co/storage/v1/object/public/product-images/studio/hoodies-charcoal-main.webp', 'Find My Size', '/size-finder'),

    ('cargos', 0, 'Cargo Pants', 'Utilitarian pocket geometry in washed olive and sturdy cotton twill.', 'https://kyrkyhrawqhrxkfzsnae.supabase.co/storage/v1/object/public/product-images/studio/pants-olive-main.webp', 'Shop Cargos', '/category/cargos?sort=newest'),
    ('cargos', 1, 'Clean Utility Cut', 'Relaxed comfort balanced with a tailored ankle taper.', 'https://kyrkyhrawqhrxkfzsnae.supabase.co/storage/v1/object/public/product-images/studio/pants-sand-main.webp', 'Size Analyser', '/size-finder'),

    ('joggers', 0, 'Joggers Edit', 'Tapered knit and woven joggers built for travel and active days.', 'https://kyrkyhrawqhrxkfzsnae.supabase.co/storage/v1/object/public/product-images/studio/pants-navy-main.webp', 'Shop Joggers', '/category/joggers?sort=newest'),
    ('joggers', 1, 'Tapered Mobility', 'Soft elastic waists with crisp showroom styling.', 'https://kyrkyhrawqhrxkfzsnae.supabase.co/storage/v1/object/public/product-images/studio/pants-olive-main.webp', 'Find My Size', '/size-finder'),

    ('casual-pants', 0, 'Casual Pants', 'Relaxed everyday chinos and stretch weaves for smart-casual dressing.', 'https://kyrkyhrawqhrxkfzsnae.supabase.co/storage/v1/object/public/product-images/studio/pants-sand-main.webp', 'Shop Casual Pants', '/category/casual-pants?sort=newest'),
    ('casual-pants', 1, 'Weekend Versatility', 'Pair easily with loafers, sneakers, and polos.', 'https://kyrkyhrawqhrxkfzsnae.supabase.co/storage/v1/object/public/product-images/studio/pants-navy-main.webp', 'Check Sizes', '/size-finder'),

    ('formal-pants', 0, 'Formal Trousers', 'Crease-resistant tailored trousers across Raymond, Van Heusen, and Peter England.', 'https://kyrkyhrawqhrxkfzsnae.supabase.co/storage/v1/object/public/product-images/studio/pants-navy-main.webp', 'Shop Formal Pants', '/category/formal-pants?sort=newest'),
    ('formal-pants', 1, 'Boardroom Precision', 'Crisp waistbands and clean drape built for full office days.', 'https://kyrkyhrawqhrxkfzsnae.supabase.co/storage/v1/object/public/product-images/studio/shirts-white-main.webp', 'Size Analyser', '/size-finder'),

    ('linen-pants', 0, 'Linen Pants', 'Airy natural linen-blend trousers crafted for warm Tamil Nadu days.', 'https://kyrkyhrawqhrxkfzsnae.supabase.co/storage/v1/object/public/product-images/studio/pants-sand-main.webp', 'Shop Linen Pants', '/category/linen-pants?sort=newest'),
    ('linen-pants', 1, 'Breathable Drape', 'Relaxed silhouettes tailored for coastal and summer occasions.', 'https://kyrkyhrawqhrxkfzsnae.supabase.co/storage/v1/object/public/banners/editorial/hero-editorial-2-desktop.webp', 'Find My Size', '/size-finder'),

    ('track-pants', 0, 'Track Pants', 'Featherlight stretch bottoms built for training and casual movement.', 'https://kyrkyhrawqhrxkfzsnae.supabase.co/storage/v1/object/public/product-images/studio/pants-navy-main.webp', 'Shop Track Pants', '/category/track-pants?sort=newest'),
    ('track-pants', 1, 'Athletic Fit', 'Zip pockets and quick-dry fabric performance.', 'https://kyrkyhrawqhrxkfzsnae.supabase.co/storage/v1/object/public/product-images/studio/dryfit-burgundy-main.webp', 'Check Fit', '/size-finder'),

    ('baggy', 0, 'Baggy Fits', 'Relaxed street silhouettes with generous leg drape and washed denim finishes.', 'https://kyrkyhrawqhrxkfzsnae.supabase.co/storage/v1/object/public/product-images/studio/jeans-indigo-main.webp', 'Shop Baggy', '/category/baggy?sort=newest'),
    ('baggy', 1, 'Street Volume', 'Oversized proportions paired cleanly with heavyweight tees.', 'https://kyrkyhrawqhrxkfzsnae.supabase.co/storage/v1/object/public/product-images/studio/tshirts-navy-main.webp', 'Find My Size', '/size-finder'),

    ('shorts', 0, 'Shorts Edit', 'Tailored chino shorts and breathable knit pairs for warm days.', 'https://kyrkyhrawqhrxkfzsnae.supabase.co/storage/v1/object/public/product-images/studio/pants-olive-main.webp', 'Shop Shorts', '/category/shorts?sort=newest'),
    ('shorts', 1, 'Relaxed Length', 'Clean above-knee tailoring with comfortable stretch.', 'https://kyrkyhrawqhrxkfzsnae.supabase.co/storage/v1/object/public/product-images/studio/pants-sand-main.webp', 'Check Sizes', '/size-finder'),

    ('windcheater', 0, 'Windcheaters', 'Lightweight water-resistant shells made for unpredictable commutes.', 'https://kyrkyhrawqhrxkfzsnae.supabase.co/storage/v1/object/public/product-images/studio/jackets-olive-main.webp', 'Shop Windcheaters', '/category/windcheater?sort=newest'),
    ('windcheater', 1, 'Weather Ready', 'Packable outer layers with adjustable hems.', 'https://kyrkyhrawqhrxkfzsnae.supabase.co/storage/v1/object/public/product-images/studio/hoodies-slate-main.webp', 'Size Analyser', '/size-finder'),

    ('watches', 0, 'Watches Collection', 'Dress chronographs and clean stainless-steel daily dials.', 'https://kyrkyhrawqhrxkfzsnae.supabase.co/storage/v1/object/public/product-images/studio/watches-indigo-main.webp', 'Shop Watches', '/category/watches?sort=newest'),
    ('watches', 1, 'Obsidian Dials', 'Precision quartz pieces built for formal cuffs and casual straps.', 'https://kyrkyhrawqhrxkfzsnae.supabase.co/storage/v1/object/public/product-images/studio/watches-obsidian-main.webp', 'All Accessories', '/category/accessories'),

    ('wallets', 0, 'Leather Wallets', 'Slim full-grain bifold wallets and RFID cardholders.', 'https://kyrkyhrawqhrxkfzsnae.supabase.co/storage/v1/object/public/product-images/studio/watches-obsidian-main.webp', 'Shop Wallets', '/category/wallets?sort=newest'),
    ('wallets', 1, 'Compact Carry', 'Refined stitching crafted for front-pocket comfort.', 'https://kyrkyhrawqhrxkfzsnae.supabase.co/storage/v1/object/public/product-images/studio/watches-indigo-main.webp', 'All Accessories', '/category/accessories'),

    ('socks', 0, 'Socks Edit', 'Combed Egyptian cotton dress crew and breathable low-cut pairs.', 'https://kyrkyhrawqhrxkfzsnae.supabase.co/storage/v1/object/public/product-images/studio/shoes-cream-main.webp', 'Shop Socks', '/category/socks?sort=newest'),
    ('socks', 1, 'All-Day Cushion', 'Breathable arches built for formal shoes and sneakers.', 'https://kyrkyhrawqhrxkfzsnae.supabase.co/storage/v1/object/public/product-images/studio/watches-indigo-main.webp', 'All Accessories', '/category/accessories'),

    ('ties', 0, 'Formal Ties', 'Micro-textured silk and woven jacquard neckwear for formal suiting.', 'https://kyrkyhrawqhrxkfzsnae.supabase.co/storage/v1/object/public/product-images/studio/blazers-navy-main.webp', 'Shop Ties', '/category/ties?sort=newest'),
    ('ties', 1, 'Tailored Pairs', 'Designed to complement crisp poplin shirts and dark blazers.', 'https://kyrkyhrawqhrxkfzsnae.supabase.co/storage/v1/object/public/product-images/studio/shirts-white-main.webp', 'Shop Shirts', '/category/shirts')
)
insert into public.banners (category_slug, position, title, subtitle, image_desktop_url, cta_text, cta_url, is_active)
select s.category_slug, s.position, s.title, s.subtitle, s.image_desktop_url, s.cta_text, s.cta_url, true
from seeded s
where not exists (
  select 1 from public.banners existing
  where existing.category_slug = s.category_slug and existing.position = s.position
);

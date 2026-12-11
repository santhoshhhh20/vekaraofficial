-- Replace legacy storefront brands with the curated 27-brand Vekara roster
-- while preserving existing products and size charts cleanly.

with desired(name, slug) as (
  values
    ('Snitch', 'snitch'),
    ('The Bear House', 'the-bear-house'),
    ('U.S. Polo Assn.', 'us-polo-assn'),
    ('Jack & Jones', 'jack-and-jones'),
    ('H&M', 'hm'),
    ('Raymond', 'raymond'),
    ('Indian Terrain', 'indian-terrain'),
    ('Vekara Essentials', 'vekara-essentials'),
    ('Roadster', 'roadster'),
    ('Turtle', 'turtle'),
    ('Rare Rabbit', 'rare-rabbit'),
    ('Blackberrys', 'blackberrys'),
    ('WROGN', 'wrogn'),
    ('Celio', 'celio'),
    ('Mufti', 'mufti'),
    ('Flying Machine', 'flying-machine'),
    ('Spykar', 'spykar'),
    ('Pepe Jeans', 'pepe-jeans'),
    ('Jack & Jones Junior', 'jack-and-jones-junior'),
    ('Being Human', 'being-human'),
    ('Louis Philippe', 'louis-philippe'),
    ('Van Heusen', 'van-heusen'),
    ('Allen Solly', 'allen-solly'),
    ('Peter England', 'peter-england'),
    ('Park Avenue', 'park-avenue'),
    ('Zodiac', 'zodiac'),
    ('Arrow', 'arrow')
)
insert into public.brands (name, slug, logo_url, is_active)
select d.name, d.slug, null, true
from desired d
on conflict (slug) do update
  set name = excluded.name,
      is_active = true;

-- Deterministically reassign products from removed brands onto the 27 curated brands.
with target_brands as (
  select
    id,
    row_number() over (order by slug) - 1 as idx
  from public.brands
  where slug in (
    'snitch', 'the-bear-house', 'us-polo-assn', 'jack-and-jones', 'hm',
    'raymond', 'indian-terrain', 'vekara-essentials', 'roadster', 'turtle',
    'rare-rabbit', 'blackberrys', 'wrogn', 'celio', 'mufti',
    'flying-machine', 'spykar', 'pepe-jeans', 'jack-and-jones-junior', 'being-human',
    'louis-philippe', 'van-heusen', 'allen-solly', 'peter-england', 'park-avenue',
    'zodiac', 'arrow'
  )
),
removed_brands as (
  select id
  from public.brands
  where slug not in (
    'snitch', 'the-bear-house', 'us-polo-assn', 'jack-and-jones', 'hm',
    'raymond', 'indian-terrain', 'vekara-essentials', 'roadster', 'turtle',
    'rare-rabbit', 'blackberrys', 'wrogn', 'celio', 'mufti',
    'flying-machine', 'spykar', 'pepe-jeans', 'jack-and-jones-junior', 'being-human',
    'louis-philippe', 'van-heusen', 'allen-solly', 'peter-england', 'park-avenue',
    'zodiac', 'arrow'
  )
),
reassigned as (
  select
    p.id as product_id,
    tb.id as new_brand_id
  from public.products p
  join removed_brands rb on rb.id = p.brand_id
  join target_brands tb on tb.idx = (abs(hashtext(p.id::text)) % 27)
)
update public.products p
set brand_id = r.new_brand_id
from reassigned r
where p.id = r.product_id;

-- Ensure every active product's (brand_id, category_id) pair has a size chart before deleting removed brands.
insert into public.size_charts (brand_id, category_id, name, measurement_type)
select distinct
  p.brand_id,
  p.category_id,
  b.name || ' ' || c.name || ' Size Chart',
  coalesce(
    (select sc_tpl.measurement_type from public.size_charts sc_tpl where sc_tpl.category_id = p.category_id limit 1),
    'garment'
  )
from public.products p
join public.brands b on b.id = p.brand_id
join public.categories c on c.id = p.category_id
on conflict (brand_id, category_id) do nothing;

-- Populate size_chart_rows for any newly created size charts by copying rows from an existing chart of that category.
with template_chart as (
  select distinct on (category_id)
    id as template_chart_id,
    category_id
  from public.size_charts sc
  where exists (select 1 from public.size_chart_rows scr where scr.size_chart_id = sc.id)
  order by category_id, created_at asc
)
insert into public.size_chart_rows (
  size_chart_id,
  size_label,
  chest_cm,
  waist_cm,
  length_cm,
  shoulder_cm,
  inseam_cm,
  sort_order
)
select
  sc.id,
  r.size_label,
  r.chest_cm,
  r.waist_cm,
  r.length_cm,
  r.shoulder_cm,
  r.inseam_cm,
  r.sort_order
from public.size_charts sc
join template_chart tc on tc.category_id = sc.category_id
join public.size_chart_rows r on r.size_chart_id = tc.template_chart_id
where not exists (
  select 1 from public.size_chart_rows existing where existing.size_chart_id = sc.id
)
on conflict (size_chart_id, size_label) do nothing;

-- Remove placeholder size charts for non-garment accessories/footwear without measurement rows.
delete from public.size_charts sc
where not exists (
  select 1 from public.size_chart_rows scr where scr.size_chart_id = sc.id
);

-- Remove all legacy brands that are not in the 27-brand roster.
delete from public.brands
where slug not in (
  'snitch', 'the-bear-house', 'us-polo-assn', 'jack-and-jones', 'hm',
  'raymond', 'indian-terrain', 'vekara-essentials', 'roadster', 'turtle',
  'rare-rabbit', 'blackberrys', 'wrogn', 'celio', 'mufti',
  'flying-machine', 'spykar', 'pepe-jeans', 'jack-and-jones-junior', 'being-human',
  'louis-philippe', 'van-heusen', 'allen-solly', 'peter-england', 'park-avenue',
  'zodiac', 'arrow'
);

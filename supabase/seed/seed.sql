-- Vekara starter catalog. Safe to re-run after migration reset.
insert into public.brands(name, slug, logo_url, is_active) values
  ('Snitch','snitch',null,true),
  ('The Bear House','the-bear-house',null,true),
  ('U.S. Polo Assn.','us-polo-assn',null,true),
  ('Jack & Jones','jack-and-jones',null,true),
  ('H&M','hm',null,true),
  ('Raymond','raymond',null,true),
  ('Indian Terrain','indian-terrain',null,true),
  ('Vekara Essentials','vekara-essentials',null,true),
  ('Roadster','roadster',null,true),
  ('Turtle','turtle',null,true),
  ('Rare Rabbit','rare-rabbit',null,true),
  ('Blackberrys','blackberrys',null,true),
  ('WROGN','wrogn',null,true),
  ('Celio','celio',null,true),
  ('Mufti','mufti',null,true),
  ('Flying Machine','flying-machine',null,true),
  ('Spykar','spykar',null,true),
  ('Pepe Jeans','pepe-jeans',null,true),
  ('Jack & Jones Junior','jack-and-jones-junior',null,true),
  ('Being Human','being-human',null,true),
  ('Louis Philippe','louis-philippe',null,true),
  ('Van Heusen','van-heusen',null,true),
  ('Allen Solly','allen-solly',null,true),
  ('Peter England','peter-england',null,true),
  ('Park Avenue','park-avenue',null,true),
  ('Zodiac','zodiac',null,true),
  ('Arrow','arrow',null,true)
on conflict (slug) do update set name = excluded.name, is_active = excluded.is_active;

insert into public.categories(name, slug, parent_id, sort_order, is_active) values
  ('Apparel','apparel',null,10,true), ('Dry Fit','dry-fit',null,20,true),
  ('Footwear','footwear',null,30,true), ('Accessories','accessories',null,40,true)
on conflict (slug) do update set name=excluded.name,parent_id=null,sort_order=excluded.sort_order,is_active=true;

insert into public.categories(name, slug, parent_id, sort_order, is_active)
select child.name, child.slug, root.id, child.sort_order, true
from (values
  ('Apparel','Shirts','shirts',10), ('Apparel','Jeans','jeans',20),
  ('Apparel','Cotton Pants','cotton-pants',30), ('Apparel','Track Pants','track-pants',40),
  ('Apparel','Jackets','jackets',50), ('Apparel','T-Shirts','t-shirts',60),
  ('Apparel','Sweatshirts','sweatshirts',70), ('Apparel','Hoodies','hoodies',80),
  ('Apparel','Casual Pants','casual-pants',90), ('Apparel','Linen Pants','linen-pants',100),
  ('Apparel','Formal Pants','formal-pants',110), ('Apparel','Blazers','blazers',120),
  ('Apparel','Shorts','shorts',130), ('Apparel','Cargos','cargos',140),
  ('Apparel','Joggers','joggers',150), ('Apparel','Windcheater','windcheater',160),
  ('Dry Fit','Dry Fit T-Shirts','dry-fit-t-shirts',10),
  ('Footwear','Shoes','shoes',10),
  ('Accessories','Wallets','wallets',10), ('Accessories','Watches','watches',20),
  ('Accessories','Socks','socks',30), ('Accessories','Ties','ties',40)
) as child(parent_name,name,slug,sort_order)
join public.categories root on root.name=child.parent_name and root.parent_id is null
on conflict (slug) do update set name=excluded.name,parent_id=excluded.parent_id,sort_order=excluded.sort_order,is_active=true;

update public.categories set is_active=false where slug in ('menswear','trousers','ethnic-wear');

insert into public.products(brand_id, category_id, name, slug, description, fabric, fit, color, mrp_paise, price_paise, gst_rate, status, tags)
select b.id, c.id, seed.name, seed.slug, seed.description, seed.fabric, seed.fit, seed.color,
       seed.mrp_paise, seed.price_paise, seed.gst_rate, 'active', seed.tags
from (values
  ('vekara-essentials','shirts','Oxford Cotton Shirt','vekara-oxford-shirt','A versatile cotton button-down for everyday wear.','Cotton Oxford','Regular','White',299900,249900,5.00,array['cotton','formal','everyday']),
  ('snitch','t-shirts','Everyday Crew T-Shirt','urban-crew-tshirt','A soft cotton crew-neck tee with a clean finish.','Combed Cotton','Regular','Navy',149900,119900,5.00,array['cotton','casual','crew-neck']),
  ('louis-philippe','jeans','Tapered Denim Jeans','northline-tapered-jeans','Mid-rise denim with a comfortable tapered leg.','Cotton Denim','Tapered','Indigo',349900,299900,5.00,array['denim','tapered','casual'])
) as seed(brand_slug,category_slug,name,slug,description,fabric,fit,color,mrp_paise,price_paise,gst_rate,tags)
join public.brands b on b.slug = seed.brand_slug
join public.categories c on c.slug = seed.category_slug
on conflict (slug) do update set name=excluded.name, description=excluded.description,
  fabric=excluded.fabric, fit=excluded.fit, color=excluded.color, mrp_paise=excluded.mrp_paise,
  price_paise=excluded.price_paise, gst_rate=excluded.gst_rate, status='active', deleted_at=null, tags=excluded.tags;

insert into public.product_variants(product_id,sku,size,color,stock_qty,reserved_qty,weight_grams,is_active)
select p.id, seed.sku_prefix || '-' || sizes.size_label, sizes.size_label, p.color, 10, 0, seed.weight_grams, true
from (values
  ('vekara-oxford-shirt','VEK-OXF',220),
  ('urban-crew-tshirt','URB-TEE',180),
  ('northline-tapered-jeans','NOR-DEN',620)
) as seed(product_slug,sku_prefix,weight_grams)
join public.products p on p.slug = seed.product_slug
cross join (values ('S'),('M'),('L'),('XL')) as sizes(size_label)
on conflict (sku) do nothing;

insert into public.size_charts(brand_id,category_id,name,measurement_type)
select p.brand_id,p.category_id,b.name || ' ' || c.name || ' Size Chart','garment'
from public.products p join public.brands b on b.id=p.brand_id join public.categories c on c.id=p.category_id
where p.slug in ('vekara-oxford-shirt','urban-crew-tshirt','northline-tapered-jeans')
on conflict (brand_id,category_id) do update set name=excluded.name,measurement_type=excluded.measurement_type;
insert into public.size_chart_rows(size_chart_id,size_label,chest_cm,waist_cm,length_cm,shoulder_cm,inseam_cm,sort_order)
select sc.id, r.size_label, r.chest_cm, r.waist_cm, r.length_cm, r.shoulder_cm, r.inseam_cm, r.sort_order
from public.size_charts sc
join (values
  ('S',92.00,76.00,68.00,42.00,76.00,10),
  ('M',98.00,82.00,70.00,44.00,78.00,20),
  ('L',104.00,88.00,72.00,46.00,80.00,30),
  ('XL',110.00,94.00,74.00,48.00,82.00,40)
) as r(size_label,chest_cm,waist_cm,length_cm,shoulder_cm,inseam_cm,sort_order) on true
where exists (select 1 from public.products p where p.brand_id=sc.brand_id and p.category_id=sc.category_id and p.slug in ('vekara-oxford-shirt','urban-crew-tshirt','northline-tapered-jeans'))
on conflict (size_chart_id,size_label) do nothing;

insert into public.site_settings(key,value) values
  ('shipping_rules','{"service_area":"India","pincode_validation":"6-digit"}'::jsonb),
  ('free_shipping_threshold_paise','{"amount_paise":0}'::jsonb),
  ('cod_enabled','{"enabled":false}'::jsonb),
  ('payment_methods','{"enabled":["cashfree"]}'::jsonb),
  ('admin_whatsapp_numbers','[]'::jsonb),
  ('admin_emails','[]'::jsonb),
  ('google_sheet_id','{"id":null}'::jsonb),
  ('brand_name','"Vekara Men''s Multibrand Showroom"'::jsonb),
  ('brand_tagline','"Men''s Multibrand Showroom"'::jsonb),
  ('brand_values','["Power","Practicality","Ambition","Success","Inspiration","Discipline"]'::jsonb),
  ('store_address','"RM Towers, Dhali Road, Udumalpet – 642126, Tamil Nadu, India"'::jsonb),
  ('store_map_url','"https://www.google.com/maps/search/?api=1&query=RM+Towers%2C+Dhali+Road%2C+Udumalpet+642126%2C+Tamil+Nadu%2C+India"'::jsonb),
  ('store_hours','""'::jsonb),
  ('store_phone_primary','"+91 92065 00930"'::jsonb),
  ('store_phone_secondary','"+91 92065 00950"'::jsonb),
  ('store_email','"vekarabrandfactory@gmail.com"'::jsonb),
  ('whatsapp_number','"919206500930"'::jsonb),
  ('whatsapp_default_message','"Hi Vekara, I need help with sizing or an order."'::jsonb),
  ('instagram_url','""'::jsonb),
  ('featured_category_slugs','["shirts","jeans","cotton-pants","t-shirts","dry-fit-t-shirts","shoes","wallets","blazers"]'::jsonb),
  ('hero_fallback_headline','"Stand tall. Dress with intent."'::jsonb)
on conflict (key) do nothing;

-- Vekara commerce schema. All money is integer paise; coupon percentages use basis points.
create extension if not exists pg_trgm with schema extensions;
create extension if not exists pg_cron;
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text,
  phone text check (phone is null or phone ~ '^\+[1-9][0-9]{1,14}$'),
  role text not null default 'customer' check (role in ('customer','admin')),
  whatsapp_opt_in boolean not null default false,
  whatsapp_consent_at timestamptz,
  check (not whatsapp_opt_in or whatsapp_consent_at is not null),
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now()
);
create table public.addresses (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  full_name text not null,
  phone text not null check (phone ~ '^\+[1-9][0-9]{1,14}$'),
  line1 text not null,
  line2 text,
  landmark text,
  city text not null,
  state text not null,
  pincode text not null check (pincode ~ '^[1-9][0-9]{5}$'),
  is_default boolean not null default false,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now()
);
create table public.brands (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  name text not null,
  slug text not null unique,
  logo_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now()
);
create table public.categories (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  name text not null,
  slug text not null unique,
  parent_id uuid references public.categories(id) on delete set null,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now()
);
create table public.products (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  brand_id uuid not null references public.brands(id) on delete restrict,
  category_id uuid not null references public.categories(id) on delete restrict,
  name text not null,
  slug text not null unique,
  description text,
  fabric text,
  fit text,
  color text,
  mrp_paise bigint not null check (mrp_paise >= 0),
  price_paise bigint not null check (price_paise >= 0 and price_paise <= mrp_paise),
  gst_rate numeric(5,2) not null default 0 check (gst_rate >= 0 and gst_rate <= 100),
  status text not null default 'draft' check (status in ('draft','active','archived')),
  tags text[] not null default '{}',
  deleted_at timestamptz,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now()
);
create table public.product_variants (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  sku text not null unique,
  size text not null,
  color text,
  stock_qty integer not null default 0 check (stock_qty >= 0),
  reserved_qty integer not null default 0 check (reserved_qty >= 0 and reserved_qty <= stock_qty),
  weight_grams integer not null default 0 check (weight_grams >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now()
);
create table public.product_images (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  url text not null,
  position integer not null default 0 check (position >= 0),
  alt_text text,
  created_at timestamptz not null default pg_catalog.now(),
  unique (product_id, position)
);
create table public.size_charts (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  brand_id uuid not null references public.brands(id) on delete cascade,
  category_id uuid not null references public.categories(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  unique (brand_id, category_id)
);
create table public.size_chart_rows (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  size_chart_id uuid not null references public.size_charts(id) on delete cascade,
  size_label text not null,
  chest_cm numeric(6,2), waist_cm numeric(6,2), length_cm numeric(6,2),
  shoulder_cm numeric(6,2), inseam_cm numeric(6,2),
  sort_order integer not null default 0,
  created_at timestamptz not null default pg_catalog.now(),
  unique (size_chart_id, size_label)
);
create table public.banners (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  title text not null,
  subtitle text,
  image_desktop_url text not null,
  image_mobile_url text,
  cta_text text,
  cta_url text,
  starts_at timestamptz,
  ends_at timestamptz,
  position integer not null default 0,
  is_active boolean not null default false,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  check (ends_at is null or starts_at is null or ends_at > starts_at)
);
create table public.coupons (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  code text not null unique,
  type text not null check (type in ('percent','flat')),
  value bigint not null check (value > 0),
  min_order_paise bigint not null default 0 check (min_order_paise >= 0),
  max_uses integer check (max_uses is null or max_uses > 0),
  used_count integer not null default 0 check (used_count >= 0),
  expires_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  check (type <> 'percent' or value <= 10000)
);
comment on column public.coupons.value is 'Basis points for percent coupons (100 = 1%); integer paise for flat coupons.';
create table public.carts (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade,
  session_id text,
  status text not null default 'active' check (status in ('active','converted','abandoned')),
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  check (user_id is not null or session_id is not null)
);
create table public.cart_items (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  cart_id uuid not null references public.carts(id) on delete cascade,
  variant_id uuid not null references public.product_variants(id) on delete cascade,
  quantity integer not null check (quantity > 0),
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  unique (cart_id, variant_id)
);
create table public.wishlist_items (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  created_at timestamptz not null default pg_catalog.now(),
  unique (user_id, product_id)
);
create table public.orders (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  order_number text not null unique,
  user_id uuid references public.profiles(id) on delete set null,
  status text not null default 'pending_payment' check (status in ('pending_payment','confirmed','processing','shipped','out_for_delivery','delivered','cancelled','return_requested','returned','failed')),
  subtotal_paise bigint not null check (subtotal_paise >= 0),
  discount_paise bigint not null default 0 check (discount_paise >= 0),
  shipping_paise bigint not null default 0 check (shipping_paise >= 0),
  tax_paise bigint not null default 0 check (tax_paise >= 0),
  total_paise bigint not null check (total_paise >= 0),
  payment_status text not null default 'pending' check (payment_status in ('pending','paid','failed','partially_refunded','refunded')),
  address_snapshot jsonb not null,
  contact_snapshot jsonb not null,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now()
);
create table public.order_items (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_name text not null,
  sku text not null,
  size text not null,
  color text,
  price_paise bigint not null check (price_paise >= 0),
  quantity integer not null check (quantity > 0),
  created_at timestamptz not null default pg_catalog.now()
);
create table public.order_status_history (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  from_status text,
  to_status text not null,
  note text,
  actor_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default pg_catalog.now()
);
create table public.shipments (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  courier text,
  awb text,
  tracking_url text,
  shipped_at timestamptz,
  out_for_delivery_at timestamptz,
  delivered_at timestamptz,
  status text not null default 'pending' check (status in ('pending','shipped','out_for_delivery','delivered','exception','returned')),
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now()
);
create table public.payments (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  cashfree_order_id text not null unique,
  cf_payment_id text unique,
  amount_paise bigint not null check (amount_paise >= 0),
  status text not null default 'pending' check (status in ('pending','success','failed','cancelled','refunded')),
  method text,
  raw_webhook_payload jsonb,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now()
);
create table public.refunds (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  payment_id uuid references public.payments(id) on delete set null,
  cashfree_refund_id text unique,
  amount_paise bigint not null check (amount_paise > 0),
  status text not null default 'pending' check (status in ('pending','success','failed')),
  reason text,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now()
);
create table public.size_profiles (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  chest_cm numeric(6,2), waist_cm numeric(6,2), length_cm numeric(6,2),
  shoulder_cm numeric(6,2), inseam_cm numeric(6,2),
  fit_preference text not null default 'regular' check (fit_preference in ('slim','regular','relaxed')),
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now()
);
create table public.product_views (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  viewed_at timestamptz not null default pg_catalog.now(),
  created_at timestamptz not null default pg_catalog.now()
);
create table public.product_relations (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  related_product_id uuid not null references public.products(id) on delete cascade,
  relation_type text not null check (relation_type in ('similar','complementary','frequently_bought_together')),
  score numeric(8,5) not null default 0,
  created_at timestamptz not null default pg_catalog.now(),
  unique (product_id, related_product_id, relation_type),
  check (product_id <> related_product_id)
);
create table public.notifications_outbox (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  event_type text not null,
  channel text not null check (channel in ('email','whatsapp','sheet')),
  recipient text not null,
  payload jsonb not null,
  status text not null default 'pending' check (status in ('pending','sent','failed','dead')),
  attempts integer not null default 0 check (attempts >= 0),
  next_attempt_at timestamptz not null default pg_catalog.now(),
  last_error text,
  idempotency_key text not null unique,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now()
);
create table public.audit_logs (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  entity text not null,
  entity_id text,
  diff jsonb,
  created_at timestamptz not null default pg_catalog.now()
);
create table public.site_settings (
  key text primary key,
  value jsonb not null,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now()
);
create table public.stock_reservations (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  variant_id uuid not null references public.product_variants(id) on delete restrict,
  quantity integer not null check (quantity > 0),
  status text not null default 'reserved' check (status in ('reserved','committed','released','expired')),
  expires_at timestamptz not null default (pg_catalog.now() + interval '15 minutes'),
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  unique (order_id, variant_id)
);
create table private.order_number_counters (
  order_date date primary key,
  last_value bigint not null check (last_value > 0)
);

-- Foreign-key and query indexes (Postgres does not create FK indexes automatically).
create unique index addresses_one_default_per_user_idx on public.addresses(user_id) where is_default;
create index addresses_user_id_idx on public.addresses(user_id);
create index brands_is_active_idx on public.brands(is_active);
create index categories_parent_id_idx on public.categories(parent_id);
create index categories_is_active_sort_idx on public.categories(is_active, sort_order);
create index products_brand_id_idx on public.products(brand_id);
create index products_category_id_idx on public.products(category_id);
create index products_status_created_at_idx on public.products(status, created_at desc);
create index products_created_at_idx on public.products(created_at desc);
create index products_name_trgm_idx on public.products using gin (name extensions.gin_trgm_ops);
create index products_description_trgm_idx on public.products using gin (description extensions.gin_trgm_ops);
create index product_variants_product_id_idx on public.product_variants(product_id);
create index product_variants_is_active_idx on public.product_variants(is_active);
create index product_images_product_id_position_idx on public.product_images(product_id, position);
create index size_charts_brand_id_idx on public.size_charts(brand_id);
create index size_charts_category_id_idx on public.size_charts(category_id);
create index size_chart_rows_size_chart_id_idx on public.size_chart_rows(size_chart_id);
create index banners_active_position_idx on public.banners(is_active, position);
create index banners_created_at_idx on public.banners(created_at desc);
create index coupons_is_active_idx on public.coupons(is_active);
create index carts_user_id_idx on public.carts(user_id);
create index carts_status_idx on public.carts(status);
create unique index carts_one_active_user_idx on public.carts(user_id) where status = 'active' and user_id is not null;
create unique index carts_one_active_session_idx on public.carts(session_id) where status = 'active' and session_id is not null;
create index cart_items_cart_id_idx on public.cart_items(cart_id);
create index cart_items_variant_id_idx on public.cart_items(variant_id);
create index wishlist_items_user_id_idx on public.wishlist_items(user_id);
create index wishlist_items_product_id_idx on public.wishlist_items(product_id);
create index orders_user_id_idx on public.orders(user_id);
create index orders_status_idx on public.orders(status);
create index orders_payment_status_idx on public.orders(payment_status);
create index orders_created_at_idx on public.orders(created_at desc);
create index order_items_order_id_idx on public.order_items(order_id);
create index order_items_product_id_idx on public.order_items(product_id);
create index order_status_history_order_id_created_at_idx on public.order_status_history(order_id, created_at desc);
create index order_status_history_actor_id_idx on public.order_status_history(actor_id);
create index shipments_order_id_idx on public.shipments(order_id);
create index shipments_status_idx on public.shipments(status);
create index payments_order_id_idx on public.payments(order_id);
create index payments_status_idx on public.payments(status);
create index payments_created_at_idx on public.payments(created_at desc);
create index refunds_order_id_idx on public.refunds(order_id);
create index refunds_payment_id_idx on public.refunds(payment_id);
create index refunds_status_idx on public.refunds(status);
create index size_profiles_user_id_idx on public.size_profiles(user_id);
create index product_views_user_id_idx on public.product_views(user_id);
create index product_views_product_id_viewed_at_idx on public.product_views(product_id, viewed_at desc);
create index product_relations_related_product_id_idx on public.product_relations(related_product_id);
create index notifications_outbox_status_next_attempt_idx on public.notifications_outbox(status, next_attempt_at) where status in ('pending','failed');
create index notifications_outbox_created_at_idx on public.notifications_outbox(created_at desc);
create index audit_logs_actor_id_idx on public.audit_logs(actor_id);
create index audit_logs_entity_idx on public.audit_logs(entity, entity_id);
create index audit_logs_created_at_idx on public.audit_logs(created_at desc);
create index site_settings_created_at_idx on public.site_settings(created_at desc);
create index stock_reservations_order_id_idx on public.stock_reservations(order_id);
create index stock_reservations_variant_id_idx on public.stock_reservations(variant_id);
create index stock_reservations_status_expiry_idx on public.stock_reservations(status, expires_at);
create index stock_reservations_created_at_idx on public.stock_reservations(created_at desc);

create or replace function private.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := pg_catalog.now(); return new; end;
$$;

do $$
declare t text;
begin
  foreach t in array array['profiles','addresses','brands','categories','products','product_variants','size_charts','banners','coupons','carts','cart_items','orders','shipments','payments','refunds','size_profiles','notifications_outbox','site_settings','stock_reservations'] loop
    execute pg_catalog.format('create trigger %I before update on public.%I for each row execute function private.set_updated_at()', t || '_set_updated_at', t);
  end loop;
end $$;

create or replace function private.assign_order_number()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_date date; v_number bigint;
begin
  if new.order_number is null or new.order_number = '' then
    v_date := (pg_catalog.now() at time zone 'Asia/Kolkata')::date;
    insert into private.order_number_counters(order_date, last_value) values (v_date, 1)
    on conflict (order_date) do update set last_value = private.order_number_counters.last_value + 1
    returning last_value into v_number;
    new.order_number := 'VK-' || pg_catalog.to_char(v_date, 'YYYYMMDD') || '-' || pg_catalog.lpad(v_number::text, 4, '0');
  end if;
  return new;
end;
$$;
create trigger orders_assign_order_number before insert on public.orders for each row execute function private.assign_order_number();

create or replace function private.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin');
$$;
revoke all on function private.is_admin() from public, anon;
grant execute on function private.is_admin() to authenticated, service_role;
revoke all on function private.set_updated_at() from public, anon, authenticated;
revoke all on function private.assign_order_number() from public, anon, authenticated;

create or replace function private.bootstrap_profile()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles(id, full_name, email, phone, role)
  values (new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), nullif(new.raw_user_meta_data ->> 'name', ''), nullif(split_part(coalesce(new.email, ''), '@', 1), ''), 'Customer'),
    new.email, new.phone, 'customer')
  on conflict (id) do nothing;
  return new;
end;
$$;
create trigger auth_user_bootstrap_profile after insert on auth.users for each row execute function private.bootstrap_profile();
revoke all on function private.bootstrap_profile() from public, anon, authenticated;

-- All application tables have RLS and an administrator policy; customer policies below are explicit.
do $$
declare t text;
begin
  foreach t in array array['profiles','addresses','brands','categories','products','product_variants','product_images','size_charts','size_chart_rows','banners','coupons','carts','cart_items','wishlist_items','orders','order_items','order_status_history','shipments','payments','refunds','size_profiles','product_views','product_relations','notifications_outbox','audit_logs','site_settings','stock_reservations'] loop
    execute pg_catalog.format('alter table public.%I enable row level security', t);
    execute pg_catalog.format('create policy %I on public.%I for all to authenticated using (private.is_admin()) with check (private.is_admin())', t || '_admin_all', t);
  end loop;
end $$;
alter table private.order_number_counters enable row level security;
revoke all on private.order_number_counters from public, anon, authenticated, service_role;

create policy profiles_read_own on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy profiles_update_own on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id and role = 'customer');
create policy addresses_own on public.addresses for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy brands_public_active on public.brands for select to anon, authenticated using (is_active);
create policy categories_public_active on public.categories for select to anon, authenticated using (is_active);
create policy products_public_active on public.products for select to anon, authenticated using (status = 'active' and deleted_at is null);
create policy variants_public_active on public.product_variants for select to anon, authenticated using (is_active and exists (select 1 from public.products p where p.id = product_id and p.status = 'active' and p.deleted_at is null));
create policy product_images_public_active on public.product_images for select to anon, authenticated using (exists (select 1 from public.products p where p.id = product_id and p.status = 'active' and p.deleted_at is null));
create policy size_charts_public_active on public.size_charts for select to anon, authenticated using (exists (select 1 from public.brands b where b.id = brand_id and b.is_active) and exists (select 1 from public.categories c where c.id = category_id and c.is_active));
create policy size_chart_rows_public_active on public.size_chart_rows for select to anon, authenticated using (exists (select 1 from public.size_charts sc join public.brands b on b.id = sc.brand_id join public.categories c on c.id = sc.category_id where sc.id = size_chart_id and b.is_active and c.is_active));
create policy banners_public_active on public.banners for select to anon, authenticated using (is_active and (starts_at is null or starts_at <= pg_catalog.now()) and (ends_at is null or ends_at > pg_catalog.now()));
create policy carts_own on public.carts for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy cart_items_own on public.cart_items for all to authenticated using (exists (select 1 from public.carts c where c.id = cart_id and c.user_id = (select auth.uid()))) with check (exists (select 1 from public.carts c where c.id = cart_id and c.user_id = (select auth.uid())));
create policy wishlist_items_own on public.wishlist_items for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy orders_read_own on public.orders for select to authenticated using ((select auth.uid()) = user_id);
create policy order_items_read_own on public.order_items for select to authenticated using (exists (select 1 from public.orders o where o.id = order_id and o.user_id = (select auth.uid())));
create policy order_history_read_own on public.order_status_history for select to authenticated using (exists (select 1 from public.orders o where o.id = order_id and o.user_id = (select auth.uid())));
create policy shipments_read_own on public.shipments for select to authenticated using (exists (select 1 from public.orders o where o.id = order_id and o.user_id = (select auth.uid())));
create policy payments_read_own on public.payments for select to authenticated using (exists (select 1 from public.orders o where o.id = order_id and o.user_id = (select auth.uid())));
create policy refunds_read_own on public.refunds for select to authenticated using (exists (select 1 from public.orders o where o.id = order_id and o.user_id = (select auth.uid())));
create policy size_profiles_own on public.size_profiles for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy product_views_own on public.product_views for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy product_relations_public_active on public.product_relations for select to anon, authenticated using (exists (select 1 from public.products p where p.id = product_id and p.status = 'active' and p.deleted_at is null) and exists (select 1 from public.products p where p.id = related_product_id and p.status = 'active' and p.deleted_at is null));

-- Explicit data API grants. RLS remains the row-level boundary.
grant usage on schema public to anon, authenticated, service_role;
grant select on public.brands, public.categories, public.products, public.product_variants, public.product_images, public.size_charts, public.size_chart_rows, public.banners, public.product_relations to anon;
grant select, insert, update, delete on all tables in schema public to authenticated, service_role;
grant select on public.profiles, public.addresses, public.carts, public.cart_items, public.wishlist_items, public.orders, public.order_items, public.order_status_history, public.shipments, public.payments, public.refunds, public.size_profiles, public.product_views, public.notifications_outbox, public.audit_logs, public.site_settings to authenticated;
revoke update on public.profiles from authenticated;
grant update (full_name, phone, whatsapp_opt_in, whatsapp_consent_at) on public.profiles to authenticated;
grant select on public.brands, public.categories, public.products, public.product_variants, public.product_images, public.size_charts, public.size_chart_rows, public.banners, public.product_relations to authenticated;
grant all on all tables in schema public to service_role;

-- Inventory reservations are written only through backend RPCs using the service role.
create or replace function public.reserve_stock(p_order_id uuid, p_variant_id uuid, p_quantity integer)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_stock integer; v_reserved integer; v_reservation_id uuid; v_existing_qty integer; v_existing_status text; v_expires_at timestamptz; v_existing_found boolean := false;
begin
  if p_quantity is null or p_quantity <= 0 then raise exception 'quantity must be positive'; end if;
  perform 1 from public.orders o where o.id = p_order_id and o.status = 'pending_payment' for update;
  if not found then raise exception 'order is missing or not awaiting payment'; end if;
  select sr.id, sr.quantity, sr.status, sr.expires_at into v_reservation_id, v_existing_qty, v_existing_status, v_expires_at
    from public.stock_reservations sr where sr.order_id = p_order_id and sr.variant_id = p_variant_id for update;
  v_existing_found := found;
  select v.stock_qty, v.reserved_qty into v_stock, v_reserved
    from public.product_variants v join public.products p on p.id = v.product_id
    where v.id = p_variant_id and v.is_active and p.status = 'active' and p.deleted_at is null
    for update of v;
  if not found then raise exception 'variant is not available'; end if;
  if v_existing_found then
    if v_existing_status <> 'reserved' or v_expires_at <= pg_catalog.now() then raise exception 'existing stock reservation is no longer active'; end if;
    if p_quantity > v_existing_qty and v_stock - v_reserved < p_quantity - v_existing_qty then raise exception 'insufficient stock'; end if;
    update public.product_variants set reserved_qty = reserved_qty + p_quantity - v_existing_qty where id = p_variant_id;
    update public.stock_reservations set quantity = p_quantity where id = v_reservation_id;
    return v_reservation_id;
  end if;
  if v_stock - v_reserved < p_quantity then raise exception 'insufficient stock'; end if;
  update public.product_variants set reserved_qty = reserved_qty + p_quantity where id = p_variant_id;
  insert into public.stock_reservations(order_id, variant_id, quantity)
    values (p_order_id, p_variant_id, p_quantity) returning id into v_reservation_id;
  return v_reservation_id;
end;
$$;
create or replace function public.commit_order_stock(p_order_id uuid)
returns integer language plpgsql security definer set search_path = '' as $$
declare r record; v_count integer := 0;
begin
  perform 1 from public.orders o where o.id = p_order_id for update;
  if not found then raise exception 'order not found'; end if;
  if exists (select 1 from public.stock_reservations sr where sr.order_id = p_order_id and sr.status = 'reserved' and sr.expires_at <= pg_catalog.now()) then
    raise exception 'one or more stock reservations have expired';
  end if;
  for r in select sr.id, sr.variant_id, sr.quantity from public.stock_reservations sr
    where sr.order_id = p_order_id and sr.status = 'reserved' and sr.expires_at > pg_catalog.now()
    order by sr.variant_id, sr.id for update
  loop
    update public.product_variants set stock_qty = stock_qty - r.quantity, reserved_qty = reserved_qty - r.quantity
      where id = r.variant_id and stock_qty >= r.quantity and reserved_qty >= r.quantity;
    if not found then raise exception 'reservation inventory is inconsistent'; end if;
    update public.stock_reservations set status = 'committed' where id = r.id;
    v_count := v_count + 1;
  end loop;
  if v_count = 0 then raise exception 'no active stock reservations for order'; end if;
  return v_count;
end;
$$;

create or replace function public.release_order_stock(p_order_id uuid)
returns integer language plpgsql security definer set search_path = '' as $$
declare r record; v_count integer := 0;
begin
  perform 1 from public.orders o where o.id = p_order_id for update;
  if not found then raise exception 'order not found'; end if;
  for r in select sr.id, sr.variant_id, sr.quantity from public.stock_reservations sr
    where sr.order_id = p_order_id and sr.status = 'reserved' order by sr.variant_id, sr.id for update
  loop
    update public.product_variants set reserved_qty = reserved_qty - r.quantity
      where id = r.variant_id and reserved_qty >= r.quantity;
    if not found then raise exception 'reservation inventory is inconsistent'; end if;
    update public.stock_reservations set status = 'released' where id = r.id;
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

create or replace function public.expire_stock_reservations(p_limit integer default 500)
returns integer language plpgsql security definer set search_path = '' as $$
declare r record; v_count integer := 0;
begin
  if p_limit < 1 or p_limit > 5000 then raise exception 'limit must be between 1 and 5000'; end if;
  for r in select sr.id, sr.variant_id, sr.quantity from public.stock_reservations sr
    where sr.status = 'reserved' and sr.expires_at <= pg_catalog.now()
    order by sr.variant_id, sr.id for update skip locked limit p_limit
  loop
    update public.product_variants set reserved_qty = reserved_qty - r.quantity
      where id = r.variant_id and reserved_qty >= r.quantity;
    if not found then raise exception 'reservation inventory is inconsistent'; end if;
    update public.stock_reservations set status = 'expired' where id = r.id;
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;
revoke all on function public.reserve_stock(uuid, uuid, integer) from public, anon, authenticated;
revoke all on function public.commit_order_stock(uuid) from public, anon, authenticated;
revoke all on function public.release_order_stock(uuid) from public, anon, authenticated;
revoke all on function public.expire_stock_reservations(integer) from public, anon, authenticated;
grant execute on function public.reserve_stock(uuid, uuid, integer) to service_role;
grant execute on function public.commit_order_stock(uuid) to service_role;
grant execute on function public.release_order_stock(uuid) to service_role;
grant execute on function public.expire_stock_reservations(integer) to service_role;

-- Create bucket configuration in the migration; object operations remain Storage API calls.
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values
  ('product-images','product-images',true,10485760,array['image/jpeg','image/png','image/webp']),
  ('banners','banners',true,15728640,array['image/jpeg','image/png','image/webp']),
  ('invoices','invoices',false,20971520,array['application/pdf'])
on conflict (id) do update set name = excluded.name, public = excluded.public,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy product_images_public_read on storage.objects for select to public using (bucket_id = 'product-images');
create policy banners_public_read on storage.objects for select to public using (bucket_id = 'banners');
create policy product_images_admin_insert on storage.objects for insert to authenticated with check (bucket_id = 'product-images' and private.is_admin());
create policy product_images_admin_update on storage.objects for update to authenticated using (bucket_id = 'product-images' and private.is_admin()) with check (bucket_id = 'product-images' and private.is_admin());
create policy product_images_admin_delete on storage.objects for delete to authenticated using (bucket_id = 'product-images' and private.is_admin());
create policy banners_admin_insert on storage.objects for insert to authenticated with check (bucket_id = 'banners' and private.is_admin());
create policy banners_admin_update on storage.objects for update to authenticated using (bucket_id = 'banners' and private.is_admin()) with check (bucket_id = 'banners' and private.is_admin());
create policy banners_admin_delete on storage.objects for delete to authenticated using (bucket_id = 'banners' and private.is_admin());
create policy invoices_customer_read on storage.objects for select to authenticated using (
  bucket_id = 'invoices' and (storage.foldername(name))[1] = (select auth.uid())::text
);
create policy invoices_admin_read on storage.objects for select to authenticated using (bucket_id = 'invoices' and private.is_admin());

-- Postgres Changes for the explicitly requested live tables.
do $$
declare t text;
begin
  if exists (select 1 from pg_catalog.pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['product_variants','orders','order_status_history','banners'] loop
      if not exists (select 1 from pg_catalog.pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
        execute pg_catalog.format('alter publication supabase_realtime add table public.%I', t);
      end if;
    end loop;
  end if;
end $$;








-- Keep inventory settlement atomic with the payment status transition/webhook write.
create or replace function private.sync_order_stock_after_payment()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'success' then
    perform public.commit_order_stock(new.order_id);
  elsif new.status in ('failed','cancelled') then
    perform public.release_order_stock(new.order_id);
  end if;
  return new;
end;
$$;
revoke all on function private.sync_order_stock_after_payment() from public, anon, authenticated;
create trigger payment_status_settle_stock after update of status on public.payments
for each row when (old.status is distinct from new.status and new.status in ('success','failed','cancelled'))
execute function private.sync_order_stock_after_payment();



-- created_at indexes on remaining tables that do not already have one.
create index profiles_created_at_idx on public.profiles(created_at desc);
create index addresses_created_at_idx on public.addresses(created_at desc);
create index brands_created_at_idx on public.brands(created_at desc);
create index categories_created_at_idx on public.categories(created_at desc);
create index product_variants_created_at_idx on public.product_variants(created_at desc);
create index product_images_created_at_idx on public.product_images(created_at desc);
create index size_charts_created_at_idx on public.size_charts(created_at desc);
create index size_chart_rows_created_at_idx on public.size_chart_rows(created_at desc);
create index coupons_created_at_idx on public.coupons(created_at desc);
create index carts_created_at_idx on public.carts(created_at desc);
create index cart_items_created_at_idx on public.cart_items(created_at desc);
create index wishlist_items_created_at_idx on public.wishlist_items(created_at desc);
create index order_items_created_at_idx on public.order_items(created_at desc);
create index order_status_history_created_at_idx on public.order_status_history(created_at desc);
create index shipments_created_at_idx on public.shipments(created_at desc);
create index refunds_created_at_idx on public.refunds(created_at desc);
create index size_profiles_created_at_idx on public.size_profiles(created_at desc);
create index product_views_created_at_idx on public.product_views(created_at desc);
create index product_relations_created_at_idx on public.product_relations(created_at desc);

-- Keep provider webhook bodies server-only; browser clients receive only safe payment fields.
revoke select on public.payments from authenticated;
grant select (id, order_id, amount_paise, status, method, created_at, updated_at) on public.payments to authenticated;

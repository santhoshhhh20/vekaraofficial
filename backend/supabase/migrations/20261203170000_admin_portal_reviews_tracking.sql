-- Add product_reviews table for customer product reviews and update admin policies for email + password sessions.

create table if not exists public.product_reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  reviewer_name text not null,
  rating integer not null check (rating between 1 and 5),
  title text,
  body text not null,
  is_verified_purchase boolean not null default false,
  is_published boolean not null default true,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now()
);

create index if not exists idx_product_reviews_product_created
  on public.product_reviews (product_id, created_at desc);

alter table public.product_reviews enable row level security;

do $$
begin
  begin
    create policy product_reviews_public_select on public.product_reviews
      for select to anon, authenticated
      using (is_published = true);
  exception when duplicate_object then null;
  end;

  begin
    create policy product_reviews_user_insert on public.product_reviews
      for insert to authenticated
      with check (auth.uid() = user_id);
  exception when duplicate_object then null;
  end;

  begin
    create policy product_reviews_admin_select on public.product_reviews
      for select to authenticated
      using (private.is_admin());
  exception when duplicate_object then null;
  end;

  begin
    create policy product_reviews_admin_write on public.product_reviews
      for all to authenticated
      using (private.is_admin())
      with check (private.is_admin());
  exception when duplicate_object then null;
  end;
end $$;

-- Update restrictive admin policies to enforce 12-hour fresh auth_time without blocking password-only admin login.
do $$
declare t text;
begin
  foreach t in array array[
    'profiles','addresses','brands','categories','products','product_variants','product_images','size_charts',
    'size_chart_rows','banners','coupons','carts','cart_items','wishlist_items','orders','order_items',
    'order_status_history','shipments','payments','refunds','size_profiles','product_views','product_relations',
    'notifications_outbox','audit_logs','site_settings','stock_reservations'
  ] loop
    if exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = t and policyname = t || '_admin_requires_aal2'
    ) then
      execute pg_catalog.format(
        'alter policy %I on public.%I using (not private.is_admin() or coalesce((select (auth.jwt() ->> ''auth_time'')::bigint),0) > pg_catalog.date_part(''epoch'',pg_catalog.now() - interval ''12 hours'')::bigint) with check (not private.is_admin() or coalesce((select (auth.jwt() ->> ''auth_time'')::bigint),0) > pg_catalog.date_part(''epoch'',pg_catalog.now() - interval ''12 hours'')::bigint)',
        t || '_admin_requires_aal2',
        t
      );
    end if;
  end loop;
end $$;

do $$
begin
  if exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects' and policyname = 'storage_admin_requires_aal2'
  ) then
    alter policy storage_admin_requires_aal2 on storage.objects
      using (not private.is_admin() or coalesce((select (auth.jwt() ->> 'auth_time')::bigint),0) > pg_catalog.date_part('epoch',pg_catalog.now() - interval '12 hours')::bigint)
      with check (not private.is_admin() or coalesce((select (auth.jwt() ->> 'auth_time')::bigint),0) > pg_catalog.date_part('epoch',pg_catalog.now() - interval '12 hours')::bigint);
  end if;
end $$;

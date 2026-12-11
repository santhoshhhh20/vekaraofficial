-- Fallback from auth_time to iat in Supabase JWT claims so admin email+password sessions validate accurately in RLS.

do $$
declare t text;
begin
  foreach t in array array[
    'profiles','addresses','brands','categories','products','product_variants','product_images','size_charts',
    'size_chart_rows','banners','coupons','carts','cart_items','wishlist_items','orders','order_items',
    'order_status_history','shipments','payments','refunds','size_profiles','product_views','product_relations',
    'notifications_outbox','audit_logs','site_settings','stock_reservations','product_reviews'
  ] loop
    if exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = t and policyname = t || '_admin_requires_aal2'
    ) then
      execute pg_catalog.format(
        'alter policy %I on public.%I using (not private.is_admin() or coalesce((select (auth.jwt() ->> ''auth_time'')::bigint), (select (auth.jwt() ->> ''iat'')::bigint), 0) > pg_catalog.date_part(''epoch'', pg_catalog.now() - interval ''12 hours'')::bigint) with check (not private.is_admin() or coalesce((select (auth.jwt() ->> ''auth_time'')::bigint), (select (auth.jwt() ->> ''iat'')::bigint), 0) > pg_catalog.date_part(''epoch'', pg_catalog.now() - interval ''12 hours'')::bigint)',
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
      using (not private.is_admin() or coalesce((select (auth.jwt() ->> 'auth_time')::bigint), (select (auth.jwt() ->> 'iat')::bigint), 0) > pg_catalog.date_part('epoch', pg_catalog.now() - interval '12 hours')::bigint)
      with check (not private.is_admin() or coalesce((select (auth.jwt() ->> 'auth_time')::bigint), (select (auth.jwt() ->> 'iat')::bigint), 0) > pg_catalog.date_part('epoch', pg_catalog.now() - interval '12 hours')::bigint);
  end if;
end $$;

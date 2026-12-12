-- Production database hardening:
-- 1. Optimize refresh_product_relations() by pre-parsing color_compatibility once in a CTE.
-- 2. Add guest cart maintenance index + cleanup_stale_guest_carts() RPC.
-- 3. Wrap product_reviews INSERT RLS check in (select auth.uid()) for initplan performance.
-- 4. Archive leftover imageless test product ('santhosh') and ensure compliance site_settings exist.

create index if not exists carts_guest_cleanup_idx
  on public.carts (updated_at)
  where user_id is null;

create or replace function public.refresh_product_relations()
returns integer
language plpgsql
set search_path = ''
as $$
declare
  v_count integer;
begin
  delete from public.product_relations where relation_type = 'similar';

  with compat_raw as (
    select
      lower(pair->>0) as c1,
      lower(pair->>1) as c2
    from public.site_settings setting,
      lateral jsonb_array_elements(
        case when jsonb_typeof(setting.value) = 'array' then setting.value else '[]'::jsonb end
      ) pair
    where setting.key = 'color_compatibility'
      and pair->>0 is not null
      and pair->>1 is not null
  ),
  compat_pairs as (
    select c1, c2 from compat_raw
    union
    select c2 as c1, c1 as c2 from compat_raw
  ),
  active_products as (
    select
      p.id,
      p.category_id,
      p.brand_id,
      p.price_paise,
      lower(nullif(btrim(p.color), '')) as color_norm,
      p.tags,
      c.parent_id
    from public.products p
    join public.categories c on c.id = p.category_id
    where p.status = 'active'
      and p.deleted_at is null
      and c.is_active
      and exists (
        select 1
        from public.product_variants v
        where v.product_id = p.id
          and v.is_active
          and v.stock_qty > v.reserved_qty
      )
  ),
  candidates as (
    select
      p_current.id as product_id,
      p_candidate.id as related_product_id,
      (
        case
          when p_current.category_id = p_candidate.category_id then 40
          when p_current.parent_id is not null and p_current.parent_id = p_candidate.parent_id then 20
          else 0
        end::numeric
        + case when p_current.brand_id = p_candidate.brand_id then 15 else 0 end
        + case
            when p_current.price_paise > 0
              and abs(p_candidate.price_paise - p_current.price_paise) <= p_current.price_paise * 0.25
            then 20 * (1 - abs(p_candidate.price_paise - p_current.price_paise) / (p_current.price_paise * 0.25))
            else 0
          end
        + case
            when p_current.tags && p_candidate.tags then
              least((select count(*) * 10 from (select unnest(p_current.tags) intersect select unnest(p_candidate.tags)) shared_tags), 20)
            else 0
          end
        + case
            when exists (
              select 1 from compat_pairs cp
              where cp.c1 = p_current.color_norm and cp.c2 = p_candidate.color_norm
            ) then 10
            else 0
          end
      ) as score
    from active_products p_current
    join active_products p_candidate on p_current.id <> p_candidate.id
    where (
      p_current.category_id = p_candidate.category_id
      or (p_current.parent_id is not null and p_current.parent_id = p_candidate.parent_id)
      or p_current.brand_id = p_candidate.brand_id
      or (p_current.price_paise > 0 and abs(p_candidate.price_paise - p_current.price_paise) <= p_current.price_paise * 0.25)
      or p_current.tags && p_candidate.tags
    )
  ),
  ranked as (
    select
      product_id,
      related_product_id,
      score,
      row_number() over (partition by product_id order by score desc, related_product_id) as position
    from candidates
    where score > 0
  )
  insert into public.product_relations (product_id, related_product_id, relation_type, score)
  select product_id, related_product_id, 'similar', score
  from ranked
  where position <= 8;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.refresh_product_relations() from public, anon, authenticated;
grant execute on function public.refresh_product_relations() to service_role;

create or replace function public.cleanup_stale_guest_carts(p_age interval default interval '1 day')
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_deleted integer;
begin
  delete from public.carts c
  where c.user_id is null
    and c.updated_at < pg_catalog.now() - p_age
    and not exists (select 1 from public.cart_items ci where ci.cart_id = c.id);

  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

revoke all on function public.cleanup_stale_guest_carts(interval) from public, anon, authenticated;
grant execute on function public.cleanup_stale_guest_carts(interval) to service_role;

do $$
begin
  if exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'product_reviews' and policyname = 'product_reviews_user_insert') then
    alter policy product_reviews_user_insert on public.product_reviews
      with check ((select auth.uid()) = user_id);
  end if;
end $$;

update public.products
set status = 'archived',
    updated_at = pg_catalog.now()
where slug = 'santhosh'
  and status = 'active'
  and not exists (
    select 1 from public.product_images pi where pi.product_id = products.id
  );

insert into public.site_settings (key, value)
values
  ('grievance_officer_name', '"Customer Grievance Desk · Vekara Showroom"'::jsonb),
  ('grievance_officer_contact', '"vekarabrandfactory@gmail.com · +91 92065 00930"'::jsonb),
  ('grievance_ack_sla', '"Acknowledgement within 48 hours"'::jsonb),
  ('grievance_resolution_sla', '"Resolution within 30 days"'::jsonb)
on conflict (key) do nothing;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule(
      'vekara-cleanup-guest-carts',
      '15 3 * * *',
      'select public.cleanup_stale_guest_carts(interval ''7 days'');'
    );
  end if;
exception when others then null;
end $$;

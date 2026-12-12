-- Bidirectional-compatible color pairs are stored in a setting so scoring can be tuned without code changes.
insert into public.site_settings(key,value) values
  ('color_compatibility','[["navy","beige"],["black","white"],["brown","cream"],["olive","beige"],["blue","grey"],["burgundy","navy"]]'::jsonb)
on conflict (key) do nothing;

create or replace function public.refresh_product_relations()
returns integer language plpgsql set search_path = '' as $$
declare v_count integer;
begin
  delete from public.product_relations where relation_type='similar';
  with active_products as (
    select p.id,p.category_id,p.brand_id,p.name,p.price_paise,p.color,p.tags,c.parent_id
    from public.products p join public.categories c on c.id=p.category_id
    where p.status='active' and p.deleted_at is null and c.is_active
      and exists (select 1 from public.product_variants v where v.product_id=p.id and v.is_active and v.stock_qty>v.reserved_qty)
  ), candidates as (
    select p_current.id as product_id,p_candidate.id as related_product_id,
      (case when p_current.category_id=p_candidate.category_id then 40
        when p_current.parent_id is not null and p_current.parent_id=p_candidate.parent_id then 20 else 0 end)::numeric
      + case when p_current.brand_id=p_candidate.brand_id then 15 else 0 end
      + case when p_current.price_paise>0 and abs(p_candidate.price_paise-p_current.price_paise)<=p_current.price_paise*0.25
        then 20*(1-abs(p_candidate.price_paise-p_current.price_paise)/(p_current.price_paise*0.25)) else 0 end
      + least((select count(*)*10 from (select unnest(p_current.tags) intersect select unnest(p_candidate.tags)) shared_tags),20)
      + case when exists (
        select 1 from public.site_settings setting,
          lateral jsonb_array_elements(case when jsonb_typeof(setting.value)='array' then setting.value else '[]'::jsonb end) pair
        where setting.key='color_compatibility' and p_current.color is not null and p_candidate.color is not null
          and ((lower(pair->>0)=lower(p_current.color) and lower(pair->>1)=lower(p_candidate.color))
            or (lower(pair->>1)=lower(p_current.color) and lower(pair->>0)=lower(p_candidate.color)))
      ) then 10 else 0 end as score
    from active_products p_current cross join active_products p_candidate
    where p_current.id<>p_candidate.id and (
      p_current.category_id=p_candidate.category_id
      or (p_current.parent_id is not null and p_current.parent_id=p_candidate.parent_id)
      or p_current.brand_id=p_candidate.brand_id
      or p_current.price_paise>0 and abs(p_candidate.price_paise-p_current.price_paise)<=p_current.price_paise*0.25
      or p_current.tags && p_candidate.tags
      or exists (
        select 1 from public.site_settings setting,
          lateral jsonb_array_elements(case when jsonb_typeof(setting.value)='array' then setting.value else '[]'::jsonb end) pair
        where setting.key='color_compatibility' and p_current.color is not null and p_candidate.color is not null
          and ((lower(pair->>0)=lower(p_current.color) and lower(pair->>1)=lower(p_candidate.color))
            or (lower(pair->>1)=lower(p_current.color) and lower(pair->>0)=lower(p_candidate.color)))
      )
    )
  ), ranked as (
    select product_id,related_product_id,score,row_number() over(partition by product_id order by score desc,related_product_id) as position
    from candidates where score>0
  )
  insert into public.product_relations(product_id,related_product_id,relation_type,score)
  select product_id,related_product_id,'similar',score from ranked where position<=8;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;
revoke all on function public.refresh_product_relations() from public,anon,authenticated;
grant execute on function public.refresh_product_relations() to service_role;

select cron.schedule('vekara-related-products-nightly','0 3 * * *','select public.refresh_product_relations();');

create or replace function public.product_co_occurrence(p_product_id uuid,p_since timestamptz,p_limit integer default 6)
returns table(product_id uuid,order_count bigint)
language sql stable set search_path = '' as $$
  select other_item.product_id,count(distinct anchor.order_id)::bigint as order_count
  from public.order_items anchor
  join public.orders purchase_order on purchase_order.id=anchor.order_id
  join public.order_items other_item on other_item.order_id=anchor.order_id and other_item.product_id<>p_product_id
  where anchor.product_id=p_product_id and purchase_order.created_at>=p_since
    and purchase_order.payment_status in ('paid','partially_refunded','refunded')
  group by other_item.product_id
  having count(distinct anchor.order_id)>=3
  order by order_count desc,other_item.product_id
  limit least(greatest(p_limit,1),6);
$$;
revoke all on function public.product_co_occurrence(uuid,timestamptz,integer) from public,anon,authenticated;
grant execute on function public.product_co_occurrence(uuid,timestamptz,integer) to service_role;

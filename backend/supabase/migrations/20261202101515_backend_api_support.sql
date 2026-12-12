-- Backend API transaction support: idempotent checkout and atomic order transitions.
alter table public.orders drop constraint if exists orders_status_check;
alter table public.orders add constraint orders_status_check check (status in (
  'pending_payment','paid','confirmed','packed','shipped','out_for_delivery','delivered',
  'cancelled','returned','refunded','failed','return_requested','processing'
));
alter table public.payments add column if not exists cashfree_payment_session_id text;
create index if not exists orders_user_created_cursor_idx on public.orders(user_id, created_at desc, id desc);
create index if not exists orders_status_created_cursor_idx on public.orders(status, created_at desc, id desc);

create table private.checkout_idempotency (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  owner_key text not null,
  idempotency_key text not null,
  request_hash text not null,
  order_id uuid references public.orders(id) on delete restrict,
  created_at timestamptz not null default pg_catalog.now(),
  unique(owner_key, idempotency_key)
);
alter table private.checkout_idempotency enable row level security;
revoke all on private.checkout_idempotency from public, anon, authenticated, service_role;

create or replace function public.create_checkout_order(
  p_user_id uuid,
  p_owner_key text,
  p_idempotency_key text,
  p_request_hash text,
  p_address_snapshot jsonb,
  p_contact_snapshot jsonb,
  p_items jsonb,
  p_subtotal_paise bigint,
  p_discount_paise bigint,
  p_shipping_paise bigint,
  p_tax_paise bigint,
  p_total_paise bigint,
  p_coupon_id uuid default null
)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_existing private.checkout_idempotency%rowtype;
  v_order_id uuid;
  v_coupon public.coupons%rowtype;
  v_item record;
  v_product record;
  v_line_paise bigint;
  v_subtotal bigint := 0;
  v_tax bigint := 0;
  v_expected_discount bigint := 0;
  v_line_count integer := 0;
begin
  if p_owner_key is null or length(p_owner_key) < 8 or length(p_owner_key) > 200 then raise exception 'invalid checkout owner'; end if;
  if p_idempotency_key is null or length(p_idempotency_key) < 8 or length(p_idempotency_key) > 200 then raise exception 'invalid idempotency key'; end if;
  if p_request_hash is null or length(p_request_hash) <> 64 then raise exception 'invalid request hash'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 100 then raise exception 'invalid checkout items'; end if;

  insert into private.checkout_idempotency(owner_key,idempotency_key,request_hash)
  values (p_owner_key,p_idempotency_key,p_request_hash)
  on conflict (owner_key,idempotency_key) do nothing;
  if not found then
    select * into v_existing from private.checkout_idempotency ci
      where ci.owner_key = p_owner_key and ci.idempotency_key = p_idempotency_key for update;
    if v_existing.request_hash <> p_request_hash then raise exception 'IDEMPOTENCY_CONFLICT'; end if;
    if v_existing.order_id is null then raise exception 'CHECKOUT_IN_PROGRESS'; end if;
    return v_existing.order_id;
  end if;

  if p_subtotal_paise < 0 or p_discount_paise < 0 or p_shipping_paise < 0 or p_tax_paise < 0 or p_total_paise < 0 then
    raise exception 'invalid checkout totals';
  end if;
  if p_coupon_id is not null then
    select * into v_coupon from public.coupons c where c.id = p_coupon_id for update;
    if not found or not v_coupon.is_active or (v_coupon.expires_at is not null and v_coupon.expires_at <= pg_catalog.now()) or (v_coupon.max_uses is not null and v_coupon.used_count >= v_coupon.max_uses) then
      raise exception 'COUPON_UNAVAILABLE';
    end if;
    if p_subtotal_paise < v_coupon.min_order_paise then raise exception 'COUPON_MINIMUM_NOT_MET'; end if;
    if v_coupon.type = 'percent' then
      v_expected_discount := pg_catalog.floor((p_subtotal_paise::numeric * v_coupon.value + 5000) / 10000)::bigint;
    else
      v_expected_discount := least(p_subtotal_paise, v_coupon.value);
    end if;
  end if;
  if p_discount_paise <> v_expected_discount then raise exception 'CHECKOUT_TOTAL_MISMATCH'; end if;

  insert into public.orders(user_id,status,subtotal_paise,discount_paise,shipping_paise,tax_paise,total_paise,payment_status,address_snapshot,contact_snapshot)
  values (p_user_id,'pending_payment',p_subtotal_paise,p_discount_paise,p_shipping_paise,p_tax_paise,p_total_paise,'pending',p_address_snapshot,p_contact_snapshot)
  returning id into v_order_id;

  for v_item in select * from pg_catalog.jsonb_to_recordset(p_items) as x(variant_id uuid, quantity integer) loop
    if v_item.quantity is null or v_item.quantity <= 0 then raise exception 'invalid checkout quantity'; end if;
    select v.id as variant_id, v.product_id, v.sku, v.size, coalesce(v.color,p.color) as color,
      p.name, p.price_paise, p.gst_rate
      into v_product
      from public.product_variants v join public.products p on p.id = v.product_id
      where v.id = v_item.variant_id and v.is_active and p.status = 'active' and p.deleted_at is null
      for update of v,p;
    if not found then raise exception 'PRODUCT_UNAVAILABLE'; end if;
    v_line_paise := v_product.price_paise * v_item.quantity;
    v_subtotal := v_subtotal + v_line_paise;
    v_tax := v_tax + pg_catalog.round(v_line_paise::numeric * v_product.gst_rate / 100)::bigint;
    insert into public.order_items(order_id,product_id,product_name,sku,size,color,price_paise,quantity)
    values (v_order_id,v_product.product_id,v_product.name,v_product.sku,v_product.size,v_product.color,v_product.price_paise,v_item.quantity);
    perform public.reserve_stock(v_order_id,v_item.variant_id,v_item.quantity);
    v_line_count := v_line_count + 1;
  end loop;

  if v_line_count = 0 or v_subtotal <> p_subtotal_paise or v_tax <> p_tax_paise then raise exception 'CHECKOUT_TOTAL_MISMATCH'; end if;
  if p_total_paise <> p_subtotal_paise - p_discount_paise + p_shipping_paise + p_tax_paise then raise exception 'CHECKOUT_TOTAL_MISMATCH'; end if;
  if p_coupon_id is not null then update public.coupons set used_count = used_count + 1 where id = p_coupon_id; end if;
  update private.checkout_idempotency set order_id = v_order_id
    where owner_key = p_owner_key and idempotency_key = p_idempotency_key;
  return v_order_id;
end;
$$;

create or replace function public.transition_order(
  p_order_id uuid,
  p_to_status text,
  p_note text default null,
  p_actor_id uuid default null
)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_order public.orders%rowtype; v_allowed boolean := false; v_phone text; v_email text; v_order_id uuid;
begin
  select * into v_order from public.orders o where o.id = p_order_id for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  v_allowed := case v_order.status
    when 'pending_payment' then p_to_status in ('paid','cancelled','failed')
    when 'paid' then p_to_status in ('confirmed','cancelled','refunded')
    when 'confirmed' then p_to_status in ('packed','cancelled')
    when 'packed' then p_to_status in ('shipped','cancelled')
    when 'shipped' then p_to_status in ('out_for_delivery','returned')
    when 'out_for_delivery' then p_to_status in ('delivered','returned')
    when 'delivered' then p_to_status = 'return_requested'
    when 'cancelled' then p_to_status = 'refunded'
    when 'returned' then p_to_status = 'refunded'
    when 'return_requested' then p_to_status in ('returned','refunded')
    when 'processing' then p_to_status in ('packed','cancelled')
    else false end;
  if not v_allowed then raise exception 'INVALID_ORDER_TRANSITION:%->%',v_order.status,p_to_status; end if;
  if p_to_status = 'cancelled' and v_order.status in ('shipped','out_for_delivery','delivered') then raise exception 'CANCELLATION_AFTER_SHIPPING'; end if;
  update public.orders set status = p_to_status,
    payment_status = case when p_to_status = 'paid' then 'paid' when p_to_status = 'failed' then 'failed' when p_to_status = 'refunded' then 'refunded' else payment_status end
    where id = p_order_id returning id into v_order_id;
  if p_to_status in ('cancelled','failed') then perform public.release_order_stock(p_order_id); end if;
  insert into public.order_status_history(order_id,from_status,to_status,note,actor_id)
    values (p_order_id,v_order.status,p_to_status,p_note,p_actor_id);
  v_email := coalesce(v_order.contact_snapshot ->> 'email', v_order.address_snapshot ->> 'email');
  v_phone := case when coalesce((v_order.contact_snapshot ->> 'whatsapp_opt_in')::boolean,false) then coalesce(v_order.contact_snapshot ->> 'phone', v_order.address_snapshot ->> 'phone') else null end;
  if v_email is not null and v_email <> '' then
    insert into public.notifications_outbox(event_type,channel,recipient,payload,idempotency_key)
      values ('order.status_changed','email',v_email,jsonb_build_object('order_id',p_order_id,'order_number',v_order.order_number,'from_status',v_order.status,'to_status',p_to_status),p_order_id::text || ':' || p_to_status || ':email');
  end if;
  if v_phone is not null and v_phone <> '' then
    insert into public.notifications_outbox(event_type,channel,recipient,payload,idempotency_key)
      values ('order.status_changed','whatsapp',v_phone,jsonb_build_object('order_id',p_order_id,'order_number',v_order.order_number,'from_status',v_order.status,'to_status',p_to_status),p_order_id::text || ':' || p_to_status || ':whatsapp');
  end if;
  return v_order_id;
end;
$$;

revoke all on function public.create_checkout_order(uuid,text,text,text,jsonb,jsonb,jsonb,bigint,bigint,bigint,bigint,bigint,uuid) from public, anon, authenticated;
revoke all on function public.transition_order(uuid,text,text,uuid) from public, anon, authenticated;
grant execute on function public.create_checkout_order(uuid,text,text,text,jsonb,jsonb,jsonb,bigint,bigint,bigint,bigint,bigint,uuid) to service_role;
grant execute on function public.transition_order(uuid,text,text,uuid) to service_role;

create or replace function private.enforce_cart_item_stock()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_available integer; v_enabled boolean;
begin
  select v.is_active and p.status = 'active' and p.deleted_at is null, v.stock_qty - v.reserved_qty
    into v_enabled, v_available
    from public.product_variants v join public.products p on p.id = v.product_id
    where v.id = new.variant_id for update of v;
  if not found or not v_enabled then raise exception 'VARIANT_UNAVAILABLE'; end if;
  if new.quantity > v_available then raise exception 'INSUFFICIENT_STOCK'; end if;
  return new;
end;
$$;
revoke all on function private.enforce_cart_item_stock() from public, anon, authenticated;
create trigger cart_items_check_available_stock before insert or update of variant_id, quantity on public.cart_items
for each row execute function private.enforce_cart_item_stock();

create or replace function public.set_cart_item_quantity(p_cart_id uuid, p_variant_id uuid, p_quantity integer)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_cart public.carts%rowtype; v_available integer; v_item_id uuid;
begin
  if p_quantity < 0 or p_quantity > 100 then raise exception 'INVALID_QUANTITY'; end if;
  select * into v_cart from public.carts c where c.id = p_cart_id and c.status = 'active' for update;
  if not found then raise exception 'CART_NOT_FOUND'; end if;
  if p_quantity = 0 then
    delete from public.cart_items where cart_id = p_cart_id and variant_id = p_variant_id;
    return null;
  end if;
  select v.stock_qty-v.reserved_qty into v_available from public.product_variants v join public.products p on p.id=v.product_id
    where v.id=p_variant_id and v.is_active and p.status='active' and p.deleted_at is null for update of v;
  if not found then raise exception 'VARIANT_UNAVAILABLE'; end if;
  if p_quantity > v_available then raise exception 'INSUFFICIENT_STOCK'; end if;
  insert into public.cart_items(cart_id,variant_id,quantity) values (p_cart_id,p_variant_id,p_quantity)
    on conflict (cart_id,variant_id) do update set quantity=excluded.quantity returning id into v_item_id;
  return v_item_id;
end;
$$;

create or replace function public.merge_guest_cart(p_session_id text, p_user_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_guest_id uuid; v_user_cart_id uuid; r record; v_available integer; v_existing integer; v_quantity integer;
begin
  if p_session_id is null or length(p_session_id) < 32 then raise exception 'INVALID_GUEST_SESSION'; end if;
  perform 1 from public.profiles p where p.id=p_user_id;
  if not found then raise exception 'USER_NOT_FOUND'; end if;
  select c.id into v_guest_id from public.carts c where c.session_id=p_session_id and c.user_id is null and c.status='active' for update;
  if v_guest_id is null then raise exception 'GUEST_CART_NOT_FOUND'; end if;
  select c.id into v_user_cart_id from public.carts c where c.user_id=p_user_id and c.status='active' for update;
  if v_user_cart_id is null then
    insert into public.carts(user_id,status) values (p_user_id,'active') returning id into v_user_cart_id;
  end if;
  for r in select ci.variant_id,ci.quantity from public.cart_items ci where ci.cart_id=v_guest_id order by ci.variant_id for update
  loop
    select v.stock_qty-v.reserved_qty into v_available from public.product_variants v join public.products p on p.id=v.product_id
      where v.id=r.variant_id and v.is_active and p.status='active' and p.deleted_at is null for update of v;
    if found and v_available > 0 then
      select ci.quantity into v_existing from public.cart_items ci where ci.cart_id=v_user_cart_id and ci.variant_id=r.variant_id for update;
      v_quantity := least(v_available, coalesce(v_existing,0)+r.quantity);
      insert into public.cart_items(cart_id,variant_id,quantity) values (v_user_cart_id,r.variant_id,v_quantity)
        on conflict (cart_id,variant_id) do update set quantity=excluded.quantity;
    end if;
  end loop;
  delete from public.cart_items where cart_id=v_guest_id;
  update public.carts set status='converted' where id=v_guest_id;
  return v_user_cart_id;
end;
$$;

create or replace function public.create_order_shipment(
  p_order_id uuid,p_courier text,p_awb text,p_tracking_url text,p_actor_id uuid
)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_shipment_id uuid;
begin
  perform public.transition_order(p_order_id,'shipped','Shipment created',p_actor_id);
  insert into public.shipments(order_id,courier,awb,tracking_url,shipped_at,status)
    values (p_order_id,p_courier,p_awb,p_tracking_url,pg_catalog.now(),'shipped') returning id into v_shipment_id;
  return v_shipment_id;
end;
$$;

revoke all on function private.enforce_cart_item_stock() from public, anon, authenticated;
revoke all on function public.set_cart_item_quantity(uuid,uuid,integer) from public, anon, authenticated;
revoke all on function public.merge_guest_cart(text,uuid) from public, anon, authenticated;
revoke all on function public.create_order_shipment(uuid,text,text,text,uuid) from public, anon, authenticated;
grant execute on function public.set_cart_item_quantity(uuid,uuid,integer) to service_role;
grant execute on function public.merge_guest_cart(text,uuid) to service_role;
grant execute on function public.create_order_shipment(uuid,text,text,text,uuid) to service_role;


alter table public.refunds add column if not exists idempotency_key text unique;

create or replace function public.request_refund(p_order_id uuid,p_amount_paise bigint,p_reason text,p_actor_id uuid,p_idempotency_key text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_order public.orders%rowtype; v_payment public.payments%rowtype; v_existing public.refunds%rowtype; v_refunded bigint; v_refund_id uuid; v_email text; v_phone text;
begin
  if p_amount_paise is null or p_amount_paise <= 0 or p_idempotency_key is null or length(p_idempotency_key) < 8 then raise exception 'INVALID_REFUND_REQUEST'; end if;
  select * into v_existing from public.refunds r where r.idempotency_key=p_idempotency_key for update;
  if found then
    if v_existing.order_id <> p_order_id or v_existing.amount_paise <> p_amount_paise then raise exception 'REFUND_IDEMPOTENCY_CONFLICT'; end if;
    return v_existing.id;
  end if;
  select * into v_order from public.orders o where o.id=p_order_id for update;
  if not found or v_order.payment_status not in ('paid','partially_refunded') then raise exception 'PAYMENT_NOT_CAPTURED'; end if;
  select coalesce(sum(r.amount_paise),0) into v_refunded from public.refunds r where r.order_id=p_order_id and r.status in ('pending','success');
  if v_refunded + p_amount_paise > v_order.total_paise then raise exception 'REFUND_EXCEEDS_CAPTURED_AMOUNT'; end if;
  select * into v_payment from public.payments p where p.order_id=p_order_id and p.status='success' order by p.created_at desc limit 1 for update;
  if not found then raise exception 'PAYMENT_NOT_CAPTURED'; end if;
  insert into public.refunds(order_id,payment_id,amount_paise,status,reason,idempotency_key)
    values (p_order_id,v_payment.id,p_amount_paise,'pending',p_reason,p_idempotency_key) returning id into v_refund_id;
  v_email := coalesce(v_order.contact_snapshot ->> 'email', v_order.address_snapshot ->> 'email');
  v_phone := case when coalesce((v_order.contact_snapshot ->> 'whatsapp_opt_in')::boolean,false) then coalesce(v_order.contact_snapshot ->> 'phone',v_order.address_snapshot ->> 'phone') else null end;
  if v_email is not null and v_email <> '' then
    insert into public.notifications_outbox(event_type,channel,recipient,payload,idempotency_key)
    values ('refund.requested','email',v_email,jsonb_build_object('order_id',p_order_id,'order_number',v_order.order_number,'refund_id',v_refund_id,'amount_paise',p_amount_paise),v_refund_id::text || ':email');
  end if;
  if v_phone is not null and v_phone <> '' then
    insert into public.notifications_outbox(event_type,channel,recipient,payload,idempotency_key)
    values ('refund.requested','whatsapp',v_phone,jsonb_build_object('order_id',p_order_id,'order_number',v_order.order_number,'refund_id',v_refund_id,'amount_paise',p_amount_paise),v_refund_id::text || ':whatsapp');
  end if;
  return v_refund_id;
end;
$$;
revoke all on function public.request_refund(uuid,bigint,text,uuid,text) from public, anon, authenticated;
grant execute on function public.request_refund(uuid,bigint,text,uuid,text) to service_role;

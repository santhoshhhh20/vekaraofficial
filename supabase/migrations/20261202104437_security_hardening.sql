-- Security controls for administrative MFA, rate limiting, privacy requests, and verified webhooks.

create table private.rate_limit_buckets (
  scope text not null,
  key_hash text not null check (key_hash ~ '^[0-9a-f]{64}$'),
  attempts integer not null check (attempts > 0),
  reset_at timestamptz not null,
  primary key (scope, key_hash)
);
alter table private.rate_limit_buckets enable row level security;
revoke all on private.rate_limit_buckets from public, anon, authenticated, service_role;

create table private.phone_otp_challenges (
  phone_hash text primary key check (phone_hash ~ '^[0-9a-f]{64}$'),
  attempts integer not null default 0 check (attempts between 0 and 5),
  expires_at timestamptz not null,
  resend_after timestamptz not null,
  created_at timestamptz not null default pg_catalog.now()
);
alter table private.phone_otp_challenges enable row level security;
revoke all on private.phone_otp_challenges from public, anon, authenticated, service_role;

create table private.webhook_receipts (
  provider text not null check (provider in ('cashfree','twilio')),
  event_key text not null,
  payload_sha256 text not null check (payload_sha256 ~ '^[0-9a-f]{64}$'),
  received_at timestamptz not null default pg_catalog.now(),
  primary key (provider, event_key)
);
alter table private.webhook_receipts enable row level security;
revoke all on private.webhook_receipts from public, anon, authenticated, service_role;

-- Every authenticated admin must meet AAL2 at the database boundary as well as in app code.
do $$
declare t text;
begin
  foreach t in array array[
    'profiles','addresses','brands','categories','products','product_variants','product_images','size_charts',
    'size_chart_rows','banners','coupons','carts','cart_items','wishlist_items','orders','order_items',
    'order_status_history','shipments','payments','refunds','size_profiles','product_views','product_relations',
    'notifications_outbox','audit_logs','site_settings','stock_reservations'
  ] loop
    execute pg_catalog.format('drop policy if exists %I on public.%I',t || '_admin_all',t);
    execute pg_catalog.format('create policy %I on public.%I for select to authenticated using (private.is_admin())',t || '_admin_select',t);
    execute pg_catalog.format(
      'create policy %I on public.%I as restrictive for all to authenticated using (not private.is_admin() or ((select auth.jwt() ->> ''aal'') = ''aal2'' and coalesce((select (auth.jwt() ->> ''auth_time'')::bigint),0) > pg_catalog.date_part(''epoch'',pg_catalog.now() - interval ''12 hours'')::bigint)) with check (not private.is_admin() or ((select auth.jwt() ->> ''aal'') = ''aal2'' and coalesce((select (auth.jwt() ->> ''auth_time'')::bigint),0) > pg_catalog.date_part(''epoch'',pg_catalog.now() - interval ''12 hours'')::bigint))',
      t || '_admin_requires_aal2', t
    );
  end loop;
end $$;

drop policy if exists product_images_admin_insert on storage.objects;
drop policy if exists product_images_admin_update on storage.objects;
drop policy if exists product_images_admin_delete on storage.objects;
drop policy if exists banners_admin_insert on storage.objects;
drop policy if exists banners_admin_update on storage.objects;
drop policy if exists banners_admin_delete on storage.objects;

create policy storage_admin_requires_aal2 on storage.objects as restrictive for all to authenticated
using (not private.is_admin() or ((select auth.jwt() ->> 'aal')='aal2' and coalesce((select (auth.jwt() ->> 'auth_time')::bigint),0) > pg_catalog.date_part('epoch',pg_catalog.now() - interval '12 hours')::bigint))
with check (not private.is_admin() or ((select auth.jwt() ->> 'aal')='aal2' and coalesce((select (auth.jwt() ->> 'auth_time')::bigint),0) > pg_catalog.date_part('epoch',pg_catalog.now() - interval '12 hours')::bigint));

create or replace function public.consume_rate_limit(p_scope text,p_key_hash text,p_window_seconds integer,p_limit integer)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_attempts integer; v_reset timestamptz;
begin
  if p_scope is null or p_scope !~ '^[a-z][a-z0-9_-]{1,39}$' or p_key_hash is null or p_key_hash !~ '^[0-9a-f]{64}$'
    or p_window_seconds < 1 or p_window_seconds > 86400 or p_limit < 1 or p_limit > 10000 then
    raise exception 'INVALID_RATE_LIMIT_PARAMETERS';
  end if;
  insert into private.rate_limit_buckets(scope,key_hash,attempts,reset_at)
    values (p_scope,p_key_hash,1,pg_catalog.now() + pg_catalog.make_interval(secs => p_window_seconds))
  on conflict (scope,key_hash) do update set
    attempts = case when private.rate_limit_buckets.reset_at <= pg_catalog.now() then 1 else private.rate_limit_buckets.attempts + 1 end,
    reset_at = case when private.rate_limit_buckets.reset_at <= pg_catalog.now() then pg_catalog.now() + pg_catalog.make_interval(secs => p_window_seconds) else private.rate_limit_buckets.reset_at end
  returning attempts, reset_at into v_attempts,v_reset;
  return v_attempts <= p_limit;
end;
$$;

create or replace function public.begin_phone_otp(p_phone_hash text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_inserted integer;
begin
  if p_phone_hash is null or p_phone_hash !~ '^[0-9a-f]{64}$' then raise exception 'INVALID_PHONE_HASH'; end if;
  insert into private.phone_otp_challenges(phone_hash,attempts,expires_at,resend_after)
    values (p_phone_hash,0,pg_catalog.now() + interval '5 minutes',pg_catalog.now() + interval '60 seconds')
  on conflict (phone_hash) do update set attempts=0, expires_at=pg_catalog.now() + interval '5 minutes',
    resend_after=pg_catalog.now() + interval '60 seconds', created_at=pg_catalog.now()
    where private.phone_otp_challenges.resend_after <= pg_catalog.now()
  returning 1 into v_inserted;
  return v_inserted = 1;
end;
$$;

create or replace function public.claim_phone_otp_attempt(p_phone_hash text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_attempt integer;
begin
  update private.phone_otp_challenges set attempts=attempts+1
    where phone_hash=p_phone_hash and expires_at > pg_catalog.now() and attempts < 5 returning attempts into v_attempt;
  return v_attempt is not null;
end;
$$;

create or replace function public.finish_phone_otp(p_phone_hash text)
returns void language sql security definer set search_path = '' as $$
  delete from private.phone_otp_challenges where phone_hash=p_phone_hash;
$$;

create or replace function public.record_verified_webhook(p_provider text,p_event_key text,p_payload_sha256 text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_hash text;
begin
  if p_provider not in ('cashfree','twilio') or p_event_key is null or length(p_event_key) < 1 or length(p_event_key) > 240
    or p_payload_sha256 !~ '^[0-9a-f]{64}$' then raise exception 'INVALID_WEBHOOK_RECEIPT'; end if;
  insert into private.webhook_receipts(provider,event_key,payload_sha256) values (p_provider,p_event_key,p_payload_sha256)
    on conflict (provider,event_key) do nothing;
  if found then return true; end if;
  select payload_sha256 into v_hash from private.webhook_receipts where provider=p_provider and event_key=p_event_key;
  if v_hash <> p_payload_sha256 then raise exception 'WEBHOOK_REPLAY_CONFLICT'; end if;
  return false;
end;
$$;

create or replace function public.process_cashfree_payment_webhook(
  p_event_key text,p_payload_sha256 text,p_cashfree_order_id text,p_cf_payment_id text,
  p_payment_status text,p_amount_paise bigint,p_payload jsonb
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_payment public.payments%rowtype; v_order public.orders%rowtype; v_new boolean; v_refund_id uuid; v_refund_key text; v_committed integer; v_item_count integer; v_email text; v_phone text;
begin
  if p_payment_status not in ('success','failed') or p_amount_paise < 0 or p_cf_payment_id is null or p_payload is null then
    raise exception 'INVALID_PAYMENT_WEBHOOK';
  end if;
  v_new := public.record_verified_webhook('cashfree',p_event_key,p_payload_sha256);
  select * into v_payment from public.payments p where p.cashfree_order_id=p_cashfree_order_id for update;
  if not found then raise exception 'PAYMENT_ORDER_NOT_FOUND'; end if;
  if v_payment.amount_paise <> p_amount_paise then raise exception 'PAYMENT_AMOUNT_MISMATCH'; end if;
  select * into v_order from public.orders o where o.id=v_payment.order_id for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  v_refund_key := 'cashfree-capture:' || p_cf_payment_id;
  if not v_new then
    select r.id into v_refund_id from public.refunds r where r.idempotency_key=v_refund_key;
    return pg_catalog.jsonb_build_object('processed',false,'duplicate',true,'refund_id',v_refund_id,'order_id',v_order.id,'amount_paise',v_order.total_paise,'idempotency_key',v_refund_key);
  end if;
  if v_payment.status in ('success','failed','cancelled','refunded') then
    if v_payment.status = p_payment_status then return true; end if;
    if v_payment.status = 'success' then return true; end if;
    raise exception 'PAYMENT_ALREADY_FINAL';
  end if;
  update public.payments set cf_payment_id=p_cf_payment_id,status=p_payment_status,raw_webhook_payload=p_payload
    where id=v_payment.id;
  if p_payment_status='success' and v_order.status='pending_payment' then
    perform public.transition_order(v_order.id,'paid','Cashfree payment captured',null);
    select count(*) into v_committed from public.stock_reservations sr where sr.order_id=v_order.id and sr.status='committed';
    select count(*) into v_item_count from public.order_items oi where oi.order_id=v_order.id;
    if v_committed < v_item_count then
      perform public.release_order_stock(v_order.id);
      insert into public.refunds(order_id,payment_id,amount_paise,status,reason,idempotency_key)
        values (v_order.id,v_payment.id,v_order.total_paise,'pending','Payment captured after stock reservation expiry',v_refund_key)
        on conflict (idempotency_key) do update set idempotency_key=excluded.idempotency_key returning id into v_refund_id;
    end if;
  elsif p_payment_status='success' and v_order.status in ('cancelled','failed') then
    update public.orders set payment_status='paid' where id=v_order.id;
    insert into public.refunds(order_id,payment_id,amount_paise,status,reason,idempotency_key)
      values (v_order.id,v_payment.id,v_order.total_paise,'pending','Payment captured after order cancellation',v_refund_key)
      on conflict (idempotency_key) do update set idempotency_key=excluded.idempotency_key returning id into v_refund_id;
  elsif p_payment_status='failed' and v_order.status='pending_payment' then
    perform public.transition_order(v_order.id,'failed','Cashfree payment failed',null);
  end if;
  if v_refund_id is not null then
    v_email := coalesce(v_order.contact_snapshot ->> 'email',v_order.address_snapshot ->> 'email');
    v_phone := case when coalesce((v_order.contact_snapshot ->> 'whatsapp_opt_in')::boolean,false) then coalesce(v_order.contact_snapshot ->> 'phone',v_order.address_snapshot ->> 'phone') else null end;
    if v_email is not null and v_email <> '' then
      insert into public.notifications_outbox(event_type,channel,recipient,payload,idempotency_key)
        values ('refund.requested','email',v_email,pg_catalog.jsonb_build_object('order_id',v_order.id,'order_number',v_order.order_number,'refund_id',v_refund_id,'amount_paise',v_order.total_paise),v_refund_id::text || ':email') on conflict (idempotency_key) do nothing;
    end if;
    if v_phone is not null and v_phone <> '' then
      insert into public.notifications_outbox(event_type,channel,recipient,payload,idempotency_key)
        values ('refund.requested','whatsapp',v_phone,pg_catalog.jsonb_build_object('order_id',v_order.id,'order_number',v_order.order_number,'refund_id',v_refund_id,'amount_paise',v_order.total_paise),v_refund_id::text || ':whatsapp') on conflict (idempotency_key) do nothing;
    end if;
  end if;
  return pg_catalog.jsonb_build_object('processed',true,'duplicate',false,'refund_id',v_refund_id,'order_id',v_order.id,'amount_paise',v_order.total_paise,'idempotency_key',v_refund_key);
end;
$$;

-- Do not commit inventory if payment arrives after cancellation or expired reservations.
create or replace function private.sync_order_stock_after_payment()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_order_status text;
begin
  select o.status into v_order_status from public.orders o where o.id=new.order_id for update;
  if new.status='success' and v_order_status='pending_payment'
    and not exists (select 1 from public.stock_reservations sr where sr.order_id=new.order_id and sr.status='reserved' and sr.expires_at <= pg_catalog.now())
    and exists (select 1 from public.stock_reservations sr where sr.order_id=new.order_id and sr.status='reserved' and sr.expires_at > pg_catalog.now()) then
    perform public.commit_order_stock(new.order_id);
  elsif new.status in ('failed','cancelled') and v_order_status='pending_payment' then
    perform public.release_order_stock(new.order_id);
  end if;
  return new;
end;
$$;

create or replace function public.delete_account_personal_data(p_user_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_user_id is null then raise exception 'INVALID_USER'; end if;
  update public.payments p set raw_webhook_payload=null
    where p.order_id in (select o.id from public.orders o where o.user_id=p_user_id);
  delete from public.notifications_outbox n
    where n.payload ->> 'order_id' in (select o.id::text from public.orders o where o.user_id=p_user_id);
  update public.audit_logs set actor_id=null,diff=null where actor_id=p_user_id;
  update public.orders set user_id=null,address_snapshot='{}'::jsonb,contact_snapshot='{}'::jsonb
    where user_id=p_user_id;
  delete from auth.users where id=p_user_id;
end;
$$;

revoke all on function public.consume_rate_limit(text,text,integer,integer) from public,anon,authenticated;
revoke all on function public.begin_phone_otp(text) from public,anon,authenticated;
revoke all on function public.claim_phone_otp_attempt(text) from public,anon,authenticated;
revoke all on function public.finish_phone_otp(text) from public,anon,authenticated;
revoke all on function public.record_verified_webhook(text,text,text) from public,anon,authenticated;
revoke all on function public.process_cashfree_payment_webhook(text,text,text,text,text,bigint,jsonb) from public,anon,authenticated;
revoke all on function public.delete_account_personal_data(uuid) from public,anon,authenticated;
grant execute on function public.consume_rate_limit(text,text,integer,integer) to service_role;
grant execute on function public.begin_phone_otp(text) to service_role;
grant execute on function public.claim_phone_otp_attempt(text) to service_role;
grant execute on function public.finish_phone_otp(text) to service_role;
grant execute on function public.record_verified_webhook(text,text,text) to service_role;
grant execute on function public.process_cashfree_payment_webhook(text,text,text,text,text,bigint,jsonb) to service_role;
grant execute on function public.delete_account_personal_data(uuid) to service_role;

-- Restrict operational webhook and limiter receipt retention to one year and rate buckets to one day.
create index rate_limit_buckets_reset_at_idx on private.rate_limit_buckets(reset_at);
create index webhook_receipts_received_at_idx on private.webhook_receipts(received_at);

select cron.schedule('vekara-security-data-cleanup','17 3 * * *', $job$
  delete from private.rate_limit_buckets where reset_at < pg_catalog.now() - interval '1 day';
  delete from private.phone_otp_challenges where expires_at < pg_catalog.now() - interval '1 day';
  delete from private.webhook_receipts where received_at < pg_catalog.now() - interval '1 year';
$job$);

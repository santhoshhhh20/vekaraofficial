-- Notification preferences and delivery leases.
alter table public.profiles add column email_updates_opt_in boolean not null default true;
alter table public.orders add column sheet_synced_at timestamptz;
alter table public.notifications_outbox add column locked_until timestamptz;
alter table public.notifications_outbox add column provider_message_sid text;
alter table public.notifications_outbox add column provider_status text;
alter table public.notifications_outbox drop constraint notifications_outbox_status_check;
alter table public.notifications_outbox add constraint notifications_outbox_status_check check (status in ('pending','processing','sent','failed','dead'));
create unique index notifications_outbox_provider_message_sid_uq on public.notifications_outbox(provider_message_sid) where provider_message_sid is not null;
create index notifications_outbox_claim_idx on public.notifications_outbox(status,next_attempt_at,locked_until,created_at);

-- Canonical, repeatable outbox insert. The unique key format is event:entity:channel:recipient.
create or replace function private.enqueue_notification(p_event text,p_entity_id text,p_channel text,p_recipient text,p_payload jsonb)
returns void language sql security definer set search_path = '' as $$
  insert into public.notifications_outbox(event_type,channel,recipient,payload,idempotency_key)
  select p_event,p_channel,p_recipient,p_payload,
    p_event || ':' || p_entity_id || ':' || p_channel || ':' || p_recipient
  where p_recipient is not null and btrim(p_recipient) <> ''
  on conflict (idempotency_key) do nothing;
$$;

create or replace function private.notification_order_payload(p_order_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select pg_catalog.jsonb_build_object(
    'entity_id',o.id,'order_id',o.id,'user_id',o.user_id,'order_number',o.order_number,'status',o.status,
    'payment_status',o.payment_status,'created_at',o.created_at,'subtotal_paise',o.subtotal_paise,
    'discount_paise',o.discount_paise,'shipping_paise',o.shipping_paise,'tax_paise',o.tax_paise,'total_paise',o.total_paise,
    'contact',o.contact_snapshot,'address',o.address_snapshot,
    'items',coalesce((select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
      'product_name',i.product_name,'sku',i.sku,'size',i.size,'color',i.color,'price_paise',i.price_paise,'quantity',i.quantity
    ) order by i.created_at) from public.order_items i where i.order_id=o.id),'[]'::jsonb),
    'shipment',(select pg_catalog.jsonb_build_object('courier',s.courier,'awb',s.awb,'tracking_url',s.tracking_url)
      from public.shipments s where s.order_id=o.id order by s.created_at desc limit 1)
  ) from public.orders o where o.id=p_order_id;
$$;

create or replace function private.enqueue_order_sheet_row()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform private.enqueue_notification('order_placed',new.id::text,'sheet','orders',private.notification_order_payload(new.id));
  return new;
end;
$$;
create trigger orders_sheet_outbox_after_insert after insert on public.orders
for each row execute function private.enqueue_order_sheet_row();

create or replace function private.enqueue_order_status_notifications()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_event text; v_payload jsonb; v_email text; v_phone text; v_recipient text; v_contacts jsonb;
begin
  if new.status is not distinct from old.status then return new; end if;
  v_event := case new.status
    when 'paid' then 'order_placed'
    when 'confirmed' then 'order_confirmed'
    when 'shipped' then 'order_shipped'
    when 'out_for_delivery' then 'order_out_for_delivery'
    when 'delivered' then 'order_delivered'
    when 'cancelled' then 'order_cancelled'
    when 'returned' then 'return_update'
    when 'return_requested' then 'return_update'
    else null end;
  if v_event is null then return new; end if;
  v_payload := private.notification_order_payload(new.id);
  v_email := coalesce(new.contact_snapshot ->> 'email',new.address_snapshot ->> 'email');
  v_phone := coalesce(new.contact_snapshot ->> 'phone',new.address_snapshot ->> 'phone');
  if v_event in ('order_placed','order_shipped','order_delivered','order_cancelled','return_update') then
    perform private.enqueue_notification(v_event,new.id::text,'email',v_email,v_payload || pg_catalog.jsonb_build_object('audience','customer'));
  end if;
  if v_event in ('order_placed','order_shipped','order_out_for_delivery','order_delivered','order_cancelled','return_update') then
    perform private.enqueue_notification(v_event,new.id::text,'whatsapp',v_phone,v_payload || pg_catalog.jsonb_build_object('audience','customer'));
  end if;
  if v_event='order_confirmed' then
    perform private.enqueue_notification(v_event,new.id::text,'email',v_email,v_payload || pg_catalog.jsonb_build_object('audience','customer'));
  end if;
  if v_event='order_placed' then
    select s.value into v_contacts from public.site_settings s where s.key='admin_emails';
    for v_recipient in select pg_catalog.jsonb_array_elements_text(case when pg_catalog.jsonb_typeof(v_contacts)='array' then v_contacts else '[]'::jsonb end) loop
      perform private.enqueue_notification(v_event,new.id::text,'email',pg_catalog.lower(pg_catalog.btrim(v_recipient)),v_payload || pg_catalog.jsonb_build_object('audience','admin'));
    end loop;
    select s.value into v_contacts from public.site_settings s where s.key='admin_whatsapp_numbers';
    for v_recipient in select pg_catalog.jsonb_array_elements_text(case when pg_catalog.jsonb_typeof(v_contacts)='array' then v_contacts else '[]'::jsonb end) loop
      perform private.enqueue_notification(v_event,new.id::text,'whatsapp',pg_catalog.btrim(v_recipient),v_payload || pg_catalog.jsonb_build_object('audience','admin'));
    end loop;
  elsif v_event in ('order_cancelled','return_update') then
    select s.value into v_contacts from public.site_settings s where s.key='admin_whatsapp_numbers';
    for v_recipient in select pg_catalog.jsonb_array_elements_text(case when pg_catalog.jsonb_typeof(v_contacts)='array' then v_contacts else '[]'::jsonb end) loop
      perform private.enqueue_notification(v_event,new.id::text,'whatsapp',pg_catalog.btrim(v_recipient),v_payload || pg_catalog.jsonb_build_object('audience','admin'));
    end loop;
  end if;
  return new;
end;
$$;
create trigger orders_status_outbox_after_update after update of status on public.orders
for each row execute function private.enqueue_order_status_notifications();

create or replace function private.enqueue_refund_processed()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_order public.orders%rowtype; v_payload jsonb; v_email text; v_phone text;
begin
  if new.status <> 'success' or old.status = 'success' then return new; end if;
  select * into v_order from public.orders o where o.id=new.order_id;
  if not found then return new; end if;
  v_payload := private.notification_order_payload(v_order.id) || pg_catalog.jsonb_build_object(
    'entity_id',new.id,'refund_id',new.id,'refund_amount_paise',new.amount_paise,'refund_reason',new.reason
  );
  v_email := coalesce(v_order.contact_snapshot ->> 'email',v_order.address_snapshot ->> 'email');
  v_phone := coalesce(v_order.contact_snapshot ->> 'phone',v_order.address_snapshot ->> 'phone');
  perform private.enqueue_notification('refund_processed',new.id::text,'email',v_email,v_payload || pg_catalog.jsonb_build_object('audience','customer'));
  perform private.enqueue_notification('refund_processed',new.id::text,'whatsapp',v_phone,v_payload || pg_catalog.jsonb_build_object('audience','customer'));
  return new;
end;
$$;
create trigger refunds_processed_outbox_after_update after update of status on public.refunds
for each row execute function private.enqueue_refund_processed();

create or replace function public.request_refund(p_order_id uuid,p_amount_paise bigint,p_reason text,p_actor_id uuid,p_idempotency_key text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_order public.orders%rowtype; v_payment public.payments%rowtype; v_existing public.refunds%rowtype; v_refunded bigint; v_refund_id uuid;
begin
  if p_amount_paise is null or p_amount_paise <= 0 or p_idempotency_key is null or length(p_idempotency_key)<8 then raise exception 'INVALID_REFUND_REQUEST'; end if;
  select * into v_existing from public.refunds r where r.idempotency_key=p_idempotency_key for update;
  if found then
    if v_existing.order_id<>p_order_id or v_existing.amount_paise<>p_amount_paise then raise exception 'REFUND_IDEMPOTENCY_CONFLICT'; end if;
    return v_existing.id;
  end if;
  select * into v_order from public.orders o where o.id=p_order_id for update;
  if not found or v_order.payment_status not in ('paid','partially_refunded') then raise exception 'PAYMENT_NOT_CAPTURED'; end if;
  select coalesce(sum(r.amount_paise),0) into v_refunded from public.refunds r where r.order_id=p_order_id and r.status in ('pending','success');
  if v_refunded+p_amount_paise>v_order.total_paise then raise exception 'REFUND_EXCEEDS_CAPTURED_AMOUNT'; end if;
  select * into v_payment from public.payments p where p.order_id=p_order_id and p.status='success' order by p.created_at desc limit 1 for update;
  if not found then raise exception 'PAYMENT_NOT_CAPTURED'; end if;
  insert into public.refunds(order_id,payment_id,amount_paise,status,reason,idempotency_key)
    values(p_order_id,v_payment.id,p_amount_paise,'pending',p_reason,p_idempotency_key) returning id into v_refund_id;
  return v_refund_id;
end;
$$;
revoke all on function public.request_refund(uuid,bigint,text,uuid,text) from public,anon,authenticated;
grant execute on function public.request_refund(uuid,bigint,text,uuid,text) to service_role;

update public.notifications_outbox set status='sent',provider_status='superseded_legacy_event',updated_at=pg_catalog.now()
where event_type in ('order.status_changed','refund.requested') and status in ('pending','failed');

-- Replace legacy status notification fan-out; outbox events are now event-specific triggers.
create or replace function public.transition_order(p_order_id uuid,p_to_status text,p_note text default null,p_actor_id uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_order public.orders%rowtype; v_allowed boolean := false;
begin
  select * into v_order from public.orders o where o.id=p_order_id for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  v_allowed := case v_order.status
    when 'pending_payment' then p_to_status in ('paid','cancelled','failed')
    when 'paid' then p_to_status in ('confirmed','cancelled','refunded')
    when 'confirmed' then p_to_status in ('packed','cancelled')
    when 'packed' then p_to_status in ('shipped','cancelled')
    when 'shipped' then p_to_status in ('out_for_delivery','returned')
    when 'out_for_delivery' then p_to_status in ('delivered','returned')
    when 'delivered' then p_to_status='return_requested'
    when 'cancelled' then p_to_status='refunded'
    when 'returned' then p_to_status='refunded'
    when 'return_requested' then p_to_status in ('returned','refunded')
    when 'processing' then p_to_status in ('packed','cancelled')
    else false end;
  if not v_allowed then raise exception 'INVALID_ORDER_TRANSITION:%->%',v_order.status,p_to_status; end if;
  if p_to_status='cancelled' and v_order.status in ('shipped','out_for_delivery','delivered') then raise exception 'CANCELLATION_AFTER_SHIPPING'; end if;
  update public.orders set status=p_to_status,
    payment_status=case when p_to_status='paid' then 'paid' when p_to_status='failed' then 'failed' when p_to_status='refunded' then 'refunded' else payment_status end
    where id=p_order_id;
  if p_to_status in ('cancelled','failed') then perform public.release_order_stock(p_order_id); end if;
  insert into public.order_status_history(order_id,from_status,to_status,note,actor_id) values (p_order_id,v_order.status,p_to_status,p_note,p_actor_id);
  return p_order_id;
end;
$$;
revoke all on function public.transition_order(uuid,text,text,uuid) from public,anon,authenticated;
grant execute on function public.transition_order(uuid,text,text,uuid) to service_role;

-- Claim rows with a five-minute lease. Attempt count is incremented exactly when a worker claims a row.
create or replace function public.claim_notification_outbox(p_limit integer default 50)
returns setof public.notifications_outbox language plpgsql security definer set search_path = '' as $$
declare v_row record; v_emails jsonb; v_email text;
begin
  if p_limit < 1 or p_limit > 50 then raise exception 'INVALID_NOTIFICATION_BATCH_SIZE'; end if;
  for v_row in update public.notifications_outbox n set status='dead',locked_until=null,
      last_error=coalesce(n.last_error,'worker lease expired after final attempt'),updated_at=pg_catalog.now()
    where n.status='processing' and n.locked_until <= pg_catalog.now() and n.attempts >= 6 and n.event_type <> 'notification_deadletter'
    returning n.id,n.event_type,n.channel,n.recipient,n.last_error
  loop
    select s.value into v_emails from public.site_settings s where s.key='admin_emails';
    for v_email in select pg_catalog.jsonb_array_elements_text(case when pg_catalog.jsonb_typeof(v_emails)='array' then v_emails else '[]'::jsonb end) loop
      perform private.enqueue_notification('notification_deadletter',v_row.id::text,'email',pg_catalog.lower(pg_catalog.btrim(v_email)),
        pg_catalog.jsonb_build_object('entity_id',v_row.id,'source_event',v_row.event_type,'channel',v_row.channel,'error',v_row.last_error));
    end loop;
  end loop;
  return query with candidates as (
    select n.id from public.notifications_outbox n
    where ((n.status in ('pending','failed') and n.next_attempt_at <= pg_catalog.now())
       or (n.status='processing' and n.locked_until <= pg_catalog.now() and n.attempts < 6))
      and n.attempts < 6
    order by n.next_attempt_at,n.created_at
    for update skip locked limit p_limit
  )
  update public.notifications_outbox n set status='processing',attempts=n.attempts+1,
    locked_until=pg_catalog.now()+interval '5 minutes',updated_at=pg_catalog.now()
  from candidates c where n.id=c.id returning n.*;
end;
$$;

create or replace function public.finish_notification_attempt(
  p_id uuid,p_success boolean,p_error text default null,p_provider_message_sid text default null,p_provider_status text default null
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_row public.notifications_outbox%rowtype; v_emails jsonb; v_email text;
begin
  select * into v_row from public.notifications_outbox n where n.id=p_id for update;
  if not found then raise exception 'NOTIFICATION_NOT_FOUND'; end if;
  if v_row.status <> 'processing' then return pg_catalog.jsonb_build_object('updated',false,'status',v_row.status); end if;
  if p_success then
    update public.notifications_outbox set status='sent',locked_until=null,last_error=null,
      provider_message_sid=coalesce(p_provider_message_sid,provider_message_sid),provider_status=coalesce(p_provider_status,provider_status),updated_at=pg_catalog.now()
      where id=p_id;
    return pg_catalog.jsonb_build_object('updated',true,'status','sent');
  end if;
  if v_row.attempts >= 6 then
    update public.notifications_outbox set status='dead',locked_until=null,last_error=left(coalesce(p_error,'delivery failed'),500),updated_at=pg_catalog.now() where id=p_id;
    if v_row.event_type <> 'notification_deadletter' then
      select s.value into v_emails from public.site_settings s where s.key='admin_emails';
      for v_email in select pg_catalog.jsonb_array_elements_text(case when pg_catalog.jsonb_typeof(v_emails)='array' then v_emails else '[]'::jsonb end) loop
        perform private.enqueue_notification('notification_deadletter',v_row.id::text,'email',pg_catalog.lower(pg_catalog.btrim(v_email)),
          pg_catalog.jsonb_build_object('entity_id',v_row.id,'source_event',v_row.event_type,'channel',v_row.channel,'error',left(coalesce(p_error,'delivery failed'),300)));
      end loop;
    end if;
    return pg_catalog.jsonb_build_object('updated',true,'status','dead');
  end if;
  update public.notifications_outbox set status='failed',locked_until=null,last_error=left(coalesce(p_error,'delivery failed'),500),
    next_attempt_at=pg_catalog.now()+case v_row.attempts when 1 then interval '1 minute' when 2 then interval '5 minutes' when 3 then interval '15 minutes' when 4 then interval '60 minutes' else interval '360 minutes' end,
    updated_at=pg_catalog.now() where id=p_id;
  return pg_catalog.jsonb_build_object('updated',true,'status','failed');
end;
$$;

create or replace function public.update_twilio_outbox_status(p_message_sid text,p_status text,p_error_code text default null)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  update public.notifications_outbox set provider_status=left(p_status,40),
    last_error=case when p_status in ('failed','undelivered') then 'Twilio delivery status ' || left(p_status,40) || coalesce(' (' || left(p_error_code,40) || ')','') else last_error end,
    status=case when p_status in ('failed','undelivered') and status='sent' then 'failed' else status end,
    next_attempt_at=case when p_status in ('failed','undelivered') and status='sent' then pg_catalog.now() else next_attempt_at end,
    updated_at=pg_catalog.now() where provider_message_sid=p_message_sid;
  return found;
end;
$$;

revoke all on function public.claim_notification_outbox(integer) from public,anon,authenticated;
revoke all on function public.finish_notification_attempt(uuid,boolean,text,text,text) from public,anon,authenticated;
revoke all on function public.update_twilio_outbox_status(text,text,text) from public,anon,authenticated;
grant execute on function public.claim_notification_outbox(integer) to service_role;
grant execute on function public.finish_notification_attempt(uuid,boolean,text,text,text) to service_role;
grant execute on function public.update_twilio_outbox_status(text,text,text) to service_role;

-- Supabase pg_cron invokes the Edge dispatcher each minute. Store these Vault secrets after applying this migration:
-- vekara_project_url and vekara_dispatch_secret.
create extension if not exists pg_net with schema extensions;
select cron.schedule('vekara-notifications-dispatch','* * * * *',$job$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name='vekara_project_url') || '/functions/v1/dispatch-outbox',
    headers := jsonb_build_object('Content-Type','application/json','x-dispatch-secret',(select decrypted_secret from vault.decrypted_secrets where name='vekara_dispatch_secret')),
    body := '{}'::jsonb,
    timeout_milliseconds := 10000
  );
$job$);

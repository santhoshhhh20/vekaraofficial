create or replace function public.can_access_checkout_order(p_cashfree_order_id text, p_user_id uuid, p_guest_session text)
returns boolean language sql security definer set search_path = '' as $$
  select exists (
    select 1 from public.payments p join public.orders o on o.id=p.order_id
    where p.cashfree_order_id=p_cashfree_order_id and (
      (p_user_id is not null and o.user_id=p_user_id) or
      (p_user_id is null and p_guest_session is not null and exists (
        select 1 from private.checkout_idempotency ci where ci.order_id=o.id and ci.owner_key='guest:' || p_guest_session
      ))
    )
  );
$$;

create or replace function public.process_cashfree_refund_webhook(
  p_event_key text, p_payload_sha256 text, p_cf_refund_id text,
  p_refund_id text, p_refund_status text, p_amount_paise bigint, p_payload jsonb
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_refund public.refunds%rowtype; v_new boolean; v_order public.orders%rowtype; v_refunded bigint; v_full boolean;
begin
  if p_refund_status not in ('pending','success','failed') or p_amount_paise < 0 or p_payload is null then raise exception 'INVALID_REFUND_WEBHOOK'; end if;
  v_new := public.record_verified_webhook('cashfree',p_event_key,p_payload_sha256);
  select * into v_refund from public.refunds r where
    (p_cf_refund_id is not null and r.cashfree_refund_id=p_cf_refund_id) or
    (p_refund_id is not null and ('vk' || replace(r.id::text,'-',''))=p_refund_id)
    order by r.created_at desc limit 1 for update;
  if not found then raise exception 'REFUND_NOT_FOUND'; end if;
  if v_refund.amount_paise <> p_amount_paise then raise exception 'REFUND_AMOUNT_MISMATCH'; end if;
  select * into v_order from public.orders o where o.id=v_refund.order_id for update;
  if not v_new then return jsonb_build_object('processed',false,'duplicate',true,'refund_id',v_refund.id); end if;
  update public.refunds set status=p_refund_status,cashfree_refund_id=coalesce(p_cf_refund_id,cashfree_refund_id),updated_at=now() where id=v_refund.id;
  select coalesce(sum(r.amount_paise),0) into v_refunded from public.refunds r where r.order_id=v_refund.order_id and r.status='success';
  v_full := v_refunded >= v_order.total_paise;
  update public.orders set payment_status=case when v_full then 'refunded' when v_refunded > 0 then 'partially_refunded' else payment_status end where id=v_order.id;
  return jsonb_build_object('processed',true,'duplicate',false,'refund_id',v_refund.id,'order_id',v_order.id,'status',p_refund_status,'payment_status',case when v_full then 'refunded' when v_refunded > 0 then 'partially_refunded' else v_order.payment_status end);
end;
$$;

revoke all on function public.can_access_checkout_order(text,uuid,text) from public,anon,authenticated;
revoke all on function public.process_cashfree_refund_webhook(text,text,text,text,text,bigint,jsonb) from public,anon,authenticated;
grant execute on function public.can_access_checkout_order(text,uuid,text) to service_role;
grant execute on function public.process_cashfree_refund_webhook(text,text,text,text,text,bigint,jsonb) to service_role;

create or replace function public.apply_cashfree_payment_event(
  p_event_key text,p_payload_sha256 text,p_cashfree_order_id text,p_cf_payment_id text,
  p_payment_status text,p_amount_paise bigint,p_payload jsonb
)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if p_payment_status='success' then
    update public.payments set status='pending',cf_payment_id=null
      where cashfree_order_id=p_cashfree_order_id and status='failed';
  end if;
  return public.process_cashfree_payment_webhook(p_event_key,p_payload_sha256,p_cashfree_order_id,p_cf_payment_id,p_payment_status,p_amount_paise,p_payload);
end;
$$;
revoke all on function public.apply_cashfree_payment_event(text,text,text,text,text,bigint,jsonb) from public,anon,authenticated;
grant execute on function public.apply_cashfree_payment_event(text,text,text,text,text,bigint,jsonb) to service_role;

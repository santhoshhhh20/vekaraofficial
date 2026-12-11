begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions,pg_catalog;
select plan(4);

insert into auth.users(id,aud,role,email,raw_app_meta_data,raw_user_meta_data)
values ('71000000-0000-4000-8000-000000000001','authenticated','authenticated','notify@example.invalid','{}','{"full_name":"Notification Customer"}');
insert into public.site_settings(key,value) values
  ('admin_emails','["ops@example.invalid"]'::jsonb),
  ('admin_whatsapp_numbers','["+919999999991"]'::jsonb)
on conflict(key) do update set value=excluded.value;
insert into public.orders(id,user_id,status,subtotal_paise,total_paise,address_snapshot,contact_snapshot)
values ('72000000-0000-4000-8000-000000000001','71000000-0000-4000-8000-000000000001','pending_payment',10000,10000,
  '{"full_name":"Notification Customer","line1":"1 Main Road","city":"Delhi","state":"Delhi","pincode":"110001"}',
  '{"name":"Notification Customer","email":"notify@example.invalid","phone":"+919999999999","whatsapp_opt_in":true}');

select is((select count(*)::integer from public.notifications_outbox where event_type='order_placed' and channel='sheet' and payload->>'order_id'='72000000-0000-4000-8000-000000000001'),1,'order insert creates exactly one sheet row');
update public.orders set status='paid',payment_status='paid' where id='72000000-0000-4000-8000-000000000001';
select is((select count(*)::integer from public.notifications_outbox where payload->>'order_number'=(select order_number from public.orders where id='72000000-0000-4000-8000-000000000001')),5,'paid order creates customer, admin, and sheet notifications');
select is((select count(*)::integer from public.claim_notification_outbox(50)),5,'dispatcher claims each pending notification once');
do $$ declare v_row record; begin
  for v_row in select id from public.notifications_outbox where payload->>'order_number'=(select order_number from public.orders where id='72000000-0000-4000-8000-000000000001') loop
    perform public.finish_notification_attempt(v_row.id,true,null,null,'test-accepted');
  end loop;
end $$;
select is((select count(*)::integer from public.claim_notification_outbox(50)),0,'acknowledged rows are not sent a second time');

select * from finish();
rollback;

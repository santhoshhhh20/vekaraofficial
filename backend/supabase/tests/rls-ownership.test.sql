-- Run with `supabase test db` against a disposable local Supabase database.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions,pg_catalog;
select plan(12);

insert into auth.users(id,aud,role,email,raw_app_meta_data,raw_user_meta_data)
values
  ('10000000-0000-4000-8000-000000000001','authenticated','authenticated','rls-one@example.invalid','{}','{"full_name":"RLS One"}'),
  ('10000000-0000-4000-8000-000000000002','authenticated','authenticated','rls-two@example.invalid','{}','{"full_name":"RLS Two"}');
insert into public.addresses(id,user_id,full_name,phone,line1,city,state,pincode)
values
  ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','One','+919999999991','One Road','Delhi','Delhi','110001'),
  ('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002','Two','+919999999992','Two Road','Delhi','Delhi','110001');
insert into public.orders(id,user_id,status,subtotal_paise,total_paise,address_snapshot,contact_snapshot)
values
  ('30000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','pending_payment',100,100,'{}','{}'),
  ('30000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002','pending_payment',100,100,'{}','{}');
update public.profiles set role='admin' where id='10000000-0000-4000-8000-000000000002';

select ok(not exists (
  select 1 from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid=c.relnamespace
  where c.relkind in ('r','p') and (
    (n.nspname='public' and c.relname = any(array[
      'profiles','addresses','brands','categories','products','product_variants','product_images','size_charts','size_chart_rows','banners','coupons','carts','cart_items','wishlist_items','orders','order_items','order_status_history','shipments','payments','refunds','size_profiles','product_views','product_relations','notifications_outbox','audit_logs','site_settings','stock_reservations'
    ])) or (n.nspname='private' and c.relname = any(array['order_number_counters','rate_limit_buckets','phone_otp_challenges','webhook_receipts']) )
  ) and not c.relrowsecurity
), 'all application tables in public and private schemas have row level security enabled');

set local role authenticated;
select pg_catalog.set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}',true);
select is((select count(*)::integer from public.profiles),1,'customer can read only their own profile');
select is((select count(*)::integer from public.addresses),1,'customer can read only their own addresses');
select is((select count(*)::integer from public.orders),1,'customer can read only their own orders');
select is((with changed as (update public.addresses set city='Compromised' where id='20000000-0000-4000-8000-000000000002' returning 1) select count(*)::integer from changed),0,'customer cannot update another customer address');
select is((with changed as (update public.profiles set full_name='Compromised' where id='10000000-0000-4000-8000-000000000002' returning 1) select count(*)::integer from changed),0,'customer cannot update another customer profile');
select is((with changed as (update public.orders set status='cancelled' where id='30000000-0000-4000-8000-000000000002' returning 1) select count(*)::integer from changed),0,'customer cannot modify another customer order');
select throws_ok($$insert into public.addresses(user_id,full_name,phone,line1,city,state,pincode) values ('10000000-0000-4000-8000-000000000002','Nope','+919999999993','Nope Road','Delhi','Delhi','110001')$$, '42501', null, 'customer cannot create rows for another customer');
select is((select count(*)::integer from public.addresses where user_id='10000000-0000-4000-8000-000000000002'),1,'failed cross-customer insert leaves the owner row unchanged');

select pg_catalog.set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}',true);
select is((select count(*)::integer from public.profiles),0,'admin session at AAL1 cannot read protected rows');
select pg_catalog.set_config('request.jwt.claims',pg_catalog.jsonb_build_object('sub','10000000-0000-4000-8000-000000000002','role','authenticated','aal','aal2','auth_time',pg_catalog.date_part('epoch',pg_catalog.now())::bigint)::text,true);
select is((select count(*)::integer from public.profiles),2,'recent AAL2 admin session can read admin rows');
select is((with changed as (update public.profiles set full_name='Direct write blocked' where id='10000000-0000-4000-8000-000000000001' returning 1) select count(*)::integer from changed),0,'admin database API cannot bypass audited server mutations');

select * from finish();
rollback;

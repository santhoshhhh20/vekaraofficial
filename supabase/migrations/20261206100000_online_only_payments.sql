-- Disable Cash on Delivery storewide so checkout accepts online transactions only.
update public.site_settings
set value = '{"enabled": false}'::jsonb,
    updated_at = pg_catalog.now()
where key = 'cod_enabled';

insert into public.site_settings (key, value)
values ('cod_enabled', '{"enabled": false}'::jsonb)
on conflict (key) do update
  set value = '{"enabled": false}'::jsonb,
      updated_at = pg_catalog.now();

update public.site_settings
set value = '0'::jsonb,
    updated_at = pg_catalog.now()
where key = 'cod_fee_paise';

insert into public.site_settings (key, value)
values ('cod_fee_paise', '0'::jsonb)
on conflict (key) do update
  set value = '0'::jsonb,
      updated_at = pg_catalog.now();

-- Minimal database connectivity probe for GET /api/health.
create or replace function public.health_check()
returns text language sql stable security invoker set search_path = ''
as $$ select 'ok'::text; $$;
grant execute on function public.health_check() to anon, authenticated;

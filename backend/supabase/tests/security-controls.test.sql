-- A-02 / J-01. Run on disposable local DB only. No business data needed.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions,pg_catalog;
select plan(5);
select ok(not exists (
 select 1 from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid=c.relnamespace
 where n.nspname='public' and c.relkind in ('r','p') and not c.relrowsecurity
), 'A-02 every public table has RLS, including newly added tables');
select ok(not exists (
 select 1 from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid=p.pronamespace
 where n.nspname in ('public','private') and p.prosecdef
 and not exists (select 1 from pg_catalog.pg_depend d where d.objid=p.oid and d.deptype='e')
 and not coalesce(p.proconfig @> array['search_path=""'],false)
), 'A-02 every application SECURITY DEFINER function has empty search_path');
select ok(not has_column_privilege('authenticated','public.profiles','role','UPDATE'), 'A-02 customers cannot update role');
select ok(not has_column_privilege('authenticated','public.profiles','email_verified','UPDATE'), 'A-02 customers cannot self-verify');
select ok(not exists (
 select 1 from information_schema.role_table_grants where table_schema='public' and grantee='anon'
 and privilege_type in ('INSERT','UPDATE','DELETE','TRUNCATE','TRIGGER')
), 'A-02 anonymous role has no public table writes');
select * from finish();
rollback;

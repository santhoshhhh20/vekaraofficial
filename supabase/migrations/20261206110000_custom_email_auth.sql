-- Detach public.profiles from auth.users and add custom email/password/OTP authentication tables.
do $$
declare
  v_fk text;
begin
  for v_fk in
    select c.conname
    from pg_constraint c
    join pg_class r on r.oid = c.confrelid
    join pg_namespace n on n.oid = r.relnamespace
    where c.conrelid = 'public.profiles'::regclass
      and c.contype = 'f'
      and n.nspname = 'auth'
      and r.relname = 'users'
  loop
    execute format('alter table public.profiles drop constraint %I', v_fk);
  end loop;
end $$;

alter table public.profiles
  alter column id set default pg_catalog.gen_random_uuid();

alter table public.profiles
  add column if not exists email_verified boolean not null default false,
  add column if not exists email_verified_at timestamptz;

update public.profiles
set email_verified = true,
    email_verified_at = coalesce(email_verified_at, pg_catalog.now())
where email is not null;

create unique index if not exists profiles_email_lower_uq
  on public.profiles (pg_catalog.lower(email))
  where email is not null;

drop trigger if exists auth_user_bootstrap_profile on auth.users;
drop trigger if exists auth_user_sync_profile_verification on auth.users;

create table if not exists public.auth_credentials (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  email text not null,
  password_hash text not null,
  failed_attempts integer not null default 0,
  locked_until timestamptz,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now()
);

create unique index if not exists auth_credentials_email_lower_uq
  on public.auth_credentials (pg_catalog.lower(email));

create table if not exists public.auth_email_tokens (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade,
  email text not null,
  purpose text not null check (purpose in ('signup_verify', 'login_otp', 'password_reset', 'email_change')),
  otp_hash text not null,
  link_token_hash text not null unique,
  attempts integer not null default 0,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default pg_catalog.now()
);

create index if not exists auth_email_tokens_lookup_idx
  on public.auth_email_tokens (pg_catalog.lower(email), purpose, created_at desc);

create table if not exists public.auth_sessions (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('customer', 'admin')),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default pg_catalog.now()
);

create index if not exists auth_sessions_user_idx
  on public.auth_sessions (user_id, expires_at desc);

alter table public.auth_credentials enable row level security;
alter table public.auth_email_tokens enable row level security;
alter table public.auth_sessions enable row level security;

revoke all on table public.auth_credentials from public, anon, authenticated;
revoke all on table public.auth_email_tokens from public, anon, authenticated;
revoke all on table public.auth_sessions from public, anon, authenticated;

grant all on table public.auth_credentials to service_role;
grant all on table public.auth_email_tokens to service_role;
grant all on table public.auth_sessions to service_role;

create or replace function public.delete_account_personal_data(p_user_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_user_id is null then raise exception 'INVALID_USER'; end if;
  update public.payments p set raw_webhook_payload = null
    where p.order_id in (select o.id from public.orders o where o.user_id = p_user_id);
  delete from public.notifications_outbox n
    where n.payload ->> 'order_id' in (select o.id::text from public.orders o where o.user_id = p_user_id);
  update public.audit_logs set actor_id = null, diff = null where actor_id = p_user_id;
  update public.orders set user_id = null, address_snapshot = '{}'::jsonb, contact_snapshot = '{}'::jsonb
    where user_id = p_user_id;
  delete from public.profiles where id = p_user_id;
  delete from auth.users where id = p_user_id;
end;
$$;

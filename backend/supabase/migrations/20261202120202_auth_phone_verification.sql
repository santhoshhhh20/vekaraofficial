alter table public.profiles add column phone_verified boolean not null default false;
create unique index profiles_verified_phone_unique on public.profiles(phone) where phone is not null and phone_verified;

create or replace function private.bootstrap_profile()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_opt_in boolean;
begin
  v_opt_in := coalesce((new.raw_user_meta_data ->> 'whatsapp_opt_in')::boolean, false);
  insert into public.profiles(id, full_name, email, phone, phone_verified, role, whatsapp_opt_in, whatsapp_consent_at)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), nullif(new.raw_user_meta_data ->> 'name', ''), nullif(split_part(coalesce(new.email, ''), '@', 1), ''), 'Customer'),
    new.email,
    coalesce(new.phone, new.raw_user_meta_data ->> 'phone'),
    new.phone is not null and new.phone_confirmed_at is not null,
    'customer', v_opt_in,
    case when v_opt_in then coalesce((new.raw_user_meta_data ->> 'whatsapp_consent_at')::timestamptz, new.created_at) else null end
  ) on conflict (id) do nothing;
  return new;
end;
$$;
revoke all on function private.bootstrap_profile() from public, anon, authenticated;

create or replace function private.sync_profile_auth_verification()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles
     set email = new.email,
         phone = coalesce(new.phone, phone),
         phone_verified = new.phone is not null and new.phone_confirmed_at is not null
   where id = new.id;
  return new;
end;
$$;
create trigger auth_user_sync_profile_verification
after update of email, phone, phone_confirmed_at on auth.users
for each row execute function private.sync_profile_auth_verification();

drop policy if exists profiles_update_own on public.profiles;
-- Sensitive profile fields are changed only through verified Auth flows and server repositories.

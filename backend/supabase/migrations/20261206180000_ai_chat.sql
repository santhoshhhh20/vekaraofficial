-- Additive Vekara AI Chat Assistant schema (sessions, masked messages, rate limits, usage, FAQ, RLS, cron, seeds).

create table public.chat_sessions (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  token_hash text not null unique,
  user_id uuid references public.profiles(id) on delete set null,
  status text not null default 'open' check (status in ('open','handed_off','closed')),
  message_count int not null default 0 check (message_count >= 0),
  ip_hash text,
  created_at timestamptz not null default pg_catalog.now(),
  last_active_at timestamptz not null default pg_catalog.now(),
  expires_at timestamptz not null default pg_catalog.now() + interval '30 days'
);

create table public.chat_messages (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  session_id uuid not null references public.chat_sessions(id) on delete cascade,
  role text not null check (role in ('user','assistant')),
  content text not null check (char_length(content) <= 2000),
  source text not null check (source in ('local','ai','fallback','system')),
  handoff boolean not null default false,
  model text,
  input_tokens int,
  output_tokens int,
  latency_ms int,
  created_at timestamptz not null default pg_catalog.now()
);

create table public.chat_rate_limits (
  key text primary key,
  count int not null default 0,
  expires_at timestamptz not null
);

create table public.chat_usage_daily (
  day date primary key,
  ai_calls int not null default 0,
  input_tokens bigint not null default 0,
  output_tokens bigint not null default 0
);

create table public.chat_faq (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  question text not null check (char_length(question) between 3 and 200),
  answer text not null check (char_length(answer) between 3 and 1200),
  keywords text[] not null default '{}',
  is_active boolean not null default true,
  sort_order int not null default 0,
  updated_at timestamptz not null default pg_catalog.now()
);

create index chat_messages_session_idx on public.chat_messages(session_id, created_at);
create index chat_sessions_status_idx on public.chat_sessions(status, last_active_at);
create index chat_faq_active_idx on public.chat_faq(is_active, sort_order);

create trigger chat_faq_set_updated_at
  before update on public.chat_faq
  for each row execute function private.set_updated_at();

create or replace function public.chat_rate_hit(p_key text, p_limit int, p_window_seconds int)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_bucket timestamptz := pg_catalog.to_timestamp(floor(extract(epoch from pg_catalog.now()) / p_window_seconds) * p_window_seconds);
  v_count int;
begin
  insert into public.chat_rate_limits (key, count, expires_at)
  values (p_key || ':' || extract(epoch from v_bucket)::bigint, 1, v_bucket + pg_catalog.make_interval(secs => p_window_seconds))
  on conflict (key) do update set count = public.chat_rate_limits.count + 1
  returning count into v_count;
  return v_count <= p_limit;
end $$;

create or replace function public.chat_budget_consume(p_cap int)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_today date := (pg_catalog.now() at time zone 'Asia/Kolkata')::date;
  v_calls int;
begin
  insert into public.chat_usage_daily (day, ai_calls) values (v_today, 1)
  on conflict (day) do update set ai_calls = public.chat_usage_daily.ai_calls + 1
  where public.chat_usage_daily.ai_calls < p_cap
  returning ai_calls into v_calls;
  return v_calls is not null;
end $$;

create or replace function public.chat_usage_add_tokens(p_input_tokens bigint, p_output_tokens bigint)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_today date := (pg_catalog.now() at time zone 'Asia/Kolkata')::date;
begin
  insert into public.chat_usage_daily (day, ai_calls, input_tokens, output_tokens)
  values (v_today, 0, coalesce(p_input_tokens, 0), coalesce(p_output_tokens, 0))
  on conflict (day) do update
  set input_tokens = public.chat_usage_daily.input_tokens + coalesce(p_input_tokens, 0),
      output_tokens = public.chat_usage_daily.output_tokens + coalesce(p_output_tokens, 0);
end $$;

revoke all on function public.chat_rate_hit(text, int, int) from public, anon, authenticated;
grant execute on function public.chat_rate_hit(text, int, int) to service_role;
revoke all on function public.chat_budget_consume(int) from public, anon, authenticated;
grant execute on function public.chat_budget_consume(int) to service_role;
revoke all on function public.chat_usage_add_tokens(bigint, bigint) from public, anon, authenticated;
grant execute on function public.chat_usage_add_tokens(bigint, bigint) to service_role;

alter table public.chat_sessions enable row level security;
alter table public.chat_messages enable row level security;
alter table public.chat_rate_limits enable row level security;
alter table public.chat_usage_daily enable row level security;
alter table public.chat_faq enable row level security;

create policy chat_sessions_admin_select on public.chat_sessions
  for select to authenticated
  using (private.is_admin());

create policy chat_messages_admin_select on public.chat_messages
  for select to authenticated
  using (private.is_admin());

create policy chat_rate_limits_admin_select on public.chat_rate_limits
  for select to authenticated
  using (private.is_admin());

create policy chat_usage_daily_admin_select on public.chat_usage_daily
  for select to authenticated
  using (private.is_admin());

create policy chat_faq_public_select on public.chat_faq
  for select to anon, authenticated
  using (is_active = true);

create policy chat_faq_admin_all on public.chat_faq
  for all to authenticated
  using (private.is_admin())
  with check (private.is_admin());

do $$
begin
  if exists (select 1 from pg_catalog.pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_catalog.pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'chat_sessions'
    ) then
      alter publication supabase_realtime add table public.chat_sessions;
    end if;
  end if;
end $$;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule(
      'chat-retention',
      '0 3 * * *',
      $job$ delete from public.chat_sessions where expires_at < now(); delete from public.chat_usage_daily where day < current_date - 90; $job$
    );
    perform cron.schedule(
      'chat-rate-cleanup',
      '*/10 * * * *',
      $job$ delete from public.chat_rate_limits where expires_at < now(); $job$
    );
  end if;
exception when others then null;
end $$;

insert into public.site_settings (key, value) values
  ('chat_enabled', 'true'::jsonb),
  ('chat_ai_daily_cap', '1000'::jsonb),
  ('chat_session_per_minute', '6'::jsonb),
  ('chat_session_per_hour', '40'::jsonb),
  ('chat_session_message_cap', '60'::jsonb),
  ('chat_ip_per_minute', '30'::jsonb),
  ('chat_ai_welcome', '"Hi, welcome to Vekara. How can I help you today?"'::jsonb),
  ('chat_disclosure', '"You are chatting with Vekara''s AI assistant. Please do not share card, UPI PIN, OTP, or password details here."'::jsonb)
on conflict (key) do nothing;

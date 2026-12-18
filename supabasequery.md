-- ============================================================================
-- Lumen — Clean Master Database Schema for Supabase
-- Run this in Supabase Dashboard -> SQL Editor -> New Query.
--
-- Notes:
--   - All custom-auth tables enable RLS with NO anon/authenticated policies;
--     the backend uses SUPABASE_SERVICE_ROLE_KEY, which bypasses RLS.
--   - Accounts and passwords are stored encrypted (AES-256-GCM "enc$...") via
--     the Admin panel (/api/accounts); do not commit plaintext credentials here.
--   - To perform a clean wipe before running this file on a dev/staging project,
--     use the Reset SQL provided separately rather than adding destructive DROPs
--     to this schema file.
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. Accounts (Custom auth; passwords encrypted at rest by backend)
-- ----------------------------------------------------------------------------
create table if not exists public.accounts (
  email      text primary key,
  password   text not null,
  created_at timestamptz not null default now()
);
alter table public.accounts enable row level security;
drop policy if exists "Service role full access on accounts" on public.accounts;

-- ----------------------------------------------------------------------------
-- 2. Account Profiles (Profiles, server preferences, & server-side admin keys)
-- ----------------------------------------------------------------------------
create table if not exists public.account_profiles (
  email      text primary key,
  profiles   jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.account_profiles enable row level security;
drop policy if exists "Service role full access on account_profiles" on public.account_profiles;

-- ----------------------------------------------------------------------------
-- 3. Account Devices (Connected sessions per account)
-- ----------------------------------------------------------------------------
create table if not exists public.account_devices (
  email      text primary key,
  devices    jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.account_devices enable row level security;
drop policy if exists "Service role full access on account_devices" on public.account_devices;

drop function if exists public.upsert_device(text, jsonb);
create or replace function public.upsert_device(
  p_email  text,
  p_device jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_email   text := lower(trim(coalesce(p_email, '')));
  v_dev_id  text := trim(coalesce(p_device->>'id', ''));
  v_existing jsonb := '[]'::jsonb;
  v_merged  jsonb;
begin
  if v_email = '' or v_dev_id = '' then
    return '[]'::jsonb;
  end if;

  select devices into v_existing
  from public.account_devices
  where email = v_email;

  select coalesce(
    jsonb_agg(elem),
    '[]'::jsonb
  )
  into v_merged
  from (
    select p_device as elem
    union all
    select item as elem
    from jsonb_array_elements(coalesce(v_existing, '[]'::jsonb)) as item
    where coalesce(item->>'id', '') <> v_dev_id
  ) sub;

  insert into public.account_devices (email, devices, updated_at)
  values (v_email, v_merged, now())
  on conflict (email) do update set
    devices    = excluded.devices,
    updated_at = now();

  return v_merged;
end;
$$;

revoke all on function public.upsert_device(text, jsonb) from public, anon, authenticated;
grant execute on function public.upsert_device(text, jsonb) to service_role;

-- ----------------------------------------------------------------------------
-- 4. Watch Parties (Synchronized multi-user playback)
-- ----------------------------------------------------------------------------
create table if not exists public.watch_parties (
  id          uuid primary key default gen_random_uuid(),
  host_email  text not null,
  guest_email text not null,
  movie       jsonb not null,
  status      text not null default 'pending',
  playback    jsonb not null default '{"playing":false,"time":0}'::jsonb,
  updated_at  timestamptz not null default now(),
  created_at  timestamptz not null default now()
);
alter table public.watch_parties enable row level security;
drop policy if exists "Service role full access on watch_parties" on public.watch_parties;

create index if not exists watch_parties_guest_pending_idx
  on public.watch_parties (guest_email, status, created_at desc);

drop function if exists public.update_watch_party_playback(uuid, jsonb, text);
create or replace function public.update_watch_party_playback(
  p_id       uuid,
  p_playback jsonb default null,
  p_status   text default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update public.watch_parties
  set playback   = case
        when p_playback is null then playback
        else coalesce(playback, '{}'::jsonb) || p_playback
      end,
      status     = coalesce(nullif(trim(p_status), ''), status),
      updated_at = now()
  where id = p_id;
end;
$$;

revoke all on function public.update_watch_party_playback(uuid, jsonb, text) from public, anon, authenticated;
grant execute on function public.update_watch_party_playback(uuid, jsonb, text) to service_role;

-- ----------------------------------------------------------------------------
-- 5. Account Watch History (Cross-Device Continue Watching with Tombstones)
-- Key formats:
--   Movie:   {email}::{profile}::{content_id}          (e.g. user@x.com::king::550)
--   Episode: {email}::{profile}::{content_id}::s{S}e{E} (e.g. user@x.com::king::66732::s1e3)
-- ----------------------------------------------------------------------------
create table if not exists public.account_watch_history (
  key              text primary key,
  account_email    text not null default '',
  profile_name     text not null default 'default',
  content_id       text not null default '',
  content_type     text not null default 'movie',
  season_number    integer,
  episode_number   integer,
  progress_seconds numeric not null default 0,
  duration_seconds numeric not null default 0,
  completed        boolean not null default false,
  data             jsonb not null default '{}'::jsonb,
  updated_at       timestamptz not null default now(),
  deleted_at       timestamptz default null
);

alter table public.account_watch_history
  add column if not exists account_email    text not null default '',
  add column if not exists profile_name     text not null default 'default',
  add column if not exists content_id       text not null default '',
  add column if not exists content_type     text not null default 'movie',
  add column if not exists season_number    integer,
  add column if not exists episode_number   integer,
  add column if not exists progress_seconds numeric not null default 0,
  add column if not exists duration_seconds numeric not null default 0,
  add column if not exists completed        boolean not null default false,
  add column if not exists deleted_at       timestamptz default null;

alter table public.account_watch_history enable row level security;
drop policy if exists "Service role full access on account_watch_history" on public.account_watch_history;
drop policy if exists "Users can view own watch progress" on public.account_watch_history;
drop policy if exists "Users can manage own watch progress" on public.account_watch_history;

create index if not exists account_watch_history_key_prefix_idx
  on public.account_watch_history (key text_pattern_ops);

create index if not exists idx_watch_history_account_profile_active_updated
  on public.account_watch_history (account_email, profile_name, updated_at desc)
  where deleted_at is null;

create index if not exists idx_watch_history_account_profile_content
  on public.account_watch_history (account_email, profile_name, content_id);

drop function if exists public.update_movie_progress(text, text, jsonb);
drop function if exists public.upsert_profile_watch_progress(
  text, text, text, text, integer, integer, numeric, numeric, boolean, jsonb
);
drop function if exists public.upsert_profile_watch_progress(
  text, text, text, text, integer, integer, numeric, numeric, boolean, jsonb, boolean
);
create or replace function public.upsert_profile_watch_progress(
  p_account_email    text,
  p_profile_name     text,
  p_content_id       text,
  p_content_type     text default 'movie',
  p_season_number    integer default null,
  p_episode_number   integer default null,
  p_progress_seconds numeric default 0,
  p_duration_seconds numeric default 0,
  p_completed        boolean default false,
  p_data             jsonb default '{}'::jsonb,
  p_revive           boolean default false
)
returns public.account_watch_history
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_account text := lower(trim(coalesce(p_account_email, '')));
  v_profile text := coalesce(nullif(lower(trim(coalesce(p_profile_name, ''))), ''), 'default');
  v_content text := regexp_replace(trim(coalesce(p_content_id, '')), '^(movie|tv)-', '', 'i');
  v_type    text := coalesce(nullif(lower(trim(coalesce(p_content_type, ''))), ''), 'movie');
  v_key     text;
  v_now     timestamptz := now();
  v_prog    numeric := greatest(0, coalesce(p_progress_seconds, 0));
  v_dur     numeric := greatest(0, coalesce(p_duration_seconds, 0));
  v_comp    boolean := coalesce(p_completed, false);
  v_row     public.account_watch_history;
begin
  if v_account = '' or v_content = '' then
    raise exception 'account_email and content_id are required';
  end if;

  if p_season_number is not null and p_episode_number is not null then
    v_key := v_account || '::' || v_profile || '::' || v_content || '::s' || p_season_number || 'e' || p_episode_number;
  else
    v_key := v_account || '::' || v_profile || '::' || v_content;
  end if;

  insert into public.account_watch_history (
    key, account_email, profile_name, content_id, content_type,
    season_number, episode_number, progress_seconds, duration_seconds,
    completed, data, updated_at, deleted_at
  )
  values (
    v_key, v_account, v_profile, v_content, v_type,
    p_season_number, p_episode_number,
    v_prog, v_dur, v_comp,
    coalesce(p_data, '{}'::jsonb) || jsonb_build_object(
      'id', v_key,
      'user_id', v_account,
      'profile_name', v_profile,
      'content_id', v_content,
      'content_type', v_type,
      'season_number', p_season_number,
      'episode_number', p_episode_number,
      'progress_seconds', v_prog,
      'duration_seconds', v_dur,
      'completed', v_comp,
      'updated_at', to_char(v_now at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
    ),
    v_now,
    null
  )
  on conflict (key) do update set
    account_email    = excluded.account_email,
    profile_name     = excluded.profile_name,
    content_id       = excluded.content_id,
    content_type     = excluded.content_type,
    season_number    = excluded.season_number,
    episode_number   = excluded.episode_number,
    progress_seconds = excluded.progress_seconds,
    duration_seconds = excluded.duration_seconds,
    completed        = excluded.completed,
    data             = case
      when coalesce(p_data, '{}'::jsonb) = '{}'::jsonb
        then coalesce(public.account_watch_history.data, '{}'::jsonb) || jsonb_build_object(
          'id', v_key,
          'user_id', v_account,
          'profile_name', v_profile,
          'content_id', v_content,
          'content_type', v_type,
          'season_number', p_season_number,
          'episode_number', p_episode_number,
          'progress_seconds', v_prog,
          'duration_seconds', v_dur,
          'completed', v_comp,
          'updated_at', to_char(v_now at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
        )
      else excluded.data
    end,
    updated_at       = v_now,
    deleted_at       = case
      when coalesce(p_revive, false) then null
      else public.account_watch_history.deleted_at
    end
  where public.account_watch_history.deleted_at is null
     or coalesce(p_revive, false) = true
  returning * into v_row;

  if v_row.key is null then
    select * into v_row
    from public.account_watch_history
    where key = v_key;
  end if;

  return v_row;
end;
$$;

drop function if exists public.get_profile_continue_watching(text, text);
create or replace function public.get_profile_continue_watching(
  p_account_email text,
  p_profile_name  text
)
returns setof public.account_watch_history
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select *
  from public.account_watch_history
  where account_email = lower(trim(coalesce(p_account_email, '')))
    and profile_name = coalesce(nullif(lower(trim(coalesce(p_profile_name, ''))), ''), 'default')
    and deleted_at is null
    and content_id <> ''
    and content_id <> '__composite__'
  order by updated_at desc;
$$;

drop function if exists public.delete_profile_watch_item(text, text, text, text[]);
drop function if exists public.delete_profile_watch_item(text, text, text, text[], integer, integer);
create or replace function public.delete_profile_watch_item(
  p_account_email  text,
  p_profile_name   text,
  p_content_id     text,
  p_extra_ids      text[] default '{}',
  p_season_number  integer default null,
  p_episode_number integer default null
)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_account    text := lower(trim(coalesce(p_account_email, '')));
  v_profile    text := coalesce(nullif(lower(trim(coalesce(p_profile_name, ''))), ''), 'default');
  v_ids        text[];
  v_now        timestamptz := now();
  v_tombstoned integer := 0;
begin
  if v_account = '' or trim(coalesce(p_content_id, '')) = '' then
    return 0;
  end if;

  select array_agg(distinct regexp_replace(trim(x), '^(movie|tv)-', '', 'i'))
  into v_ids
  from unnest(array[p_content_id] || coalesce(p_extra_ids, '{}')) as x
  where x is not null and trim(x) <> '';

  if v_ids is null or array_length(v_ids, 1) is null then
    return 0;
  end if;

  if p_season_number is not null and p_episode_number is not null then
    update public.account_watch_history
    set deleted_at = v_now,
        updated_at = v_now
    where account_email = v_account
      and profile_name = v_profile
      and (
        content_id = any(v_ids)
        or regexp_replace(content_id, '^(movie|tv)-', '', 'i') = any(v_ids)
      )
      and season_number = p_season_number
      and episode_number = p_episode_number
      and deleted_at is null;
  else
    update public.account_watch_history
    set deleted_at = v_now,
        updated_at = v_now
    where account_email = v_account
      and profile_name = v_profile
      and (
        content_id = any(v_ids)
        or regexp_replace(content_id, '^(movie|tv)-', '', 'i') = any(v_ids)
      )
      and deleted_at is null;
  end if;

  get diagnostics v_tombstoned = row_count;
  return v_tombstoned;
end;
$$;

revoke all on function public.upsert_profile_watch_progress(
  text, text, text, text, integer, integer, numeric, numeric, boolean, jsonb, boolean
) from public, anon, authenticated;
grant execute on function public.upsert_profile_watch_progress(
  text, text, text, text, integer, integer, numeric, numeric, boolean, jsonb, boolean
) to service_role;

revoke all on function public.get_profile_continue_watching(
  text, text
) from public, anon, authenticated;
grant execute on function public.get_profile_continue_watching(
  text, text
) to service_role;

revoke all on function public.delete_profile_watch_item(
  text, text, text, text[], integer, integer
) from public, anon, authenticated;
grant execute on function public.delete_profile_watch_item(
  text, text, text, text[], integer, integer
) to service_role;

-- ----------------------------------------------------------------------------
-- 6. Lumen VPN Schema & Row Level Security
-- ----------------------------------------------------------------------------
create table if not exists public.vpn_countries (
  code        text primary key,
  name        text not null,
  flag_emoji  text not null default '',
  is_enabled  boolean not null default true,
  sort_order  integer not null default 100,
  created_at  timestamptz not null default now()
);
alter table public.vpn_countries enable row level security;

drop policy if exists "vpn_countries_read_enabled" on public.vpn_countries;
create policy "vpn_countries_read_enabled"
  on public.vpn_countries
  for select
  using (is_enabled = true);

insert into public.vpn_countries (code, name, flag_emoji, is_enabled, sort_order) values
  ('IN', 'India', '🇮🇳', true, 1),
  ('US', 'United States', '🇺🇸', true, 2),
  ('GB', 'United Kingdom', '🇬🇧', true, 3),
  ('DE', 'Germany', '🇩🇪', true, 4),
  ('SG', 'Singapore', '🇸🇬', true, 5),
  ('JP', 'Japan', '🇯🇵', true, 6),
  ('CA', 'Canada', '🇨🇦', true, 7),
  ('AU', 'Australia', '🇦🇺', true, 8),
  ('NL', 'Netherlands', '🇳🇱', true, 9),
  ('FR', 'France', '🇫🇷', true, 10)
on conflict (code) do nothing;

create table if not exists public.vpn_servers (
  id                uuid primary key default gen_random_uuid(),
  country_code      text not null references public.vpn_countries(code) on delete restrict,
  name              text not null,
  region            text not null,
  public_ip         text not null,
  endpoint_host     text not null,
  endpoint_port     integer not null default 51820 check (endpoint_port between 1 and 65535),
  wg_public_key     text not null,
  subnet_cidr       text not null default '10.66.0.0/24',
  dns_servers       text not null default '1.1.1.1, 9.9.9.9',
  max_peers         integer not null default 50 check (max_peers > 0),
  active_peers      integer not null default 0 check (active_peers >= 0),
  status            text not null default 'offline' check (status in ('healthy', 'degraded', 'offline')),
  last_heartbeat_at timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
alter table public.vpn_servers enable row level security;

create index if not exists vpn_servers_country_status_idx
  on public.vpn_servers (country_code, status);

create table if not exists public.vpn_devices (
  id            uuid primary key default gen_random_uuid(),
  user_email    text not null,
  device_name   text not null default 'Lumen Client',
  platform      text not null default 'windows' check (platform in ('windows', 'macos', 'linux', 'android', 'ios', 'web')),
  wg_public_key text not null unique,
  assigned_ip   text not null,
  is_revoked    boolean not null default false,
  created_at    timestamptz not null default now(),
  last_seen_at  timestamptz not null default now()
);
alter table public.vpn_devices enable row level security;

drop policy if exists "vpn_devices_owner_select" on public.vpn_devices;
create policy "vpn_devices_owner_select"
  on public.vpn_devices
  for select
  using (lower(user_email) = lower(coalesce(auth.jwt() ->> 'email', '')));

create index if not exists vpn_devices_user_email_idx
  on public.vpn_devices (lower(user_email), is_revoked);

create table if not exists public.vpn_sessions (
  id                 uuid primary key default gen_random_uuid(),
  user_email         text not null,
  device_id          uuid references public.vpn_devices(id) on delete set null,
  server_id          uuid not null references public.vpn_servers(id) on delete cascade,
  country_code       text not null references public.vpn_countries(code) on delete restrict,
  status             text not null default 'connecting'
    check (status in ('connecting', 'connected', 'reconnecting', 'disconnected', 'error')),
  assigned_exit_ip   text not null,
  assigned_tunnel_ip text not null,
  connected_at       timestamptz,
  disconnected_at    timestamptz,
  expires_at         timestamptz not null default (now() + interval '12 hours'),
  created_at         timestamptz not null default now()
);
alter table public.vpn_sessions enable row level security;

drop policy if exists "vpn_sessions_owner_select" on public.vpn_sessions;
create policy "vpn_sessions_owner_select"
  on public.vpn_sessions
  for select
  using (lower(user_email) = lower(coalesce(auth.jwt() ->> 'email', '')));

create index if not exists vpn_sessions_user_status_idx
  on public.vpn_sessions (lower(user_email), status, created_at desc);

create table if not exists public.vpn_usage_counters (
  user_email    text not null,
  period_date   date not null default current_date,
  bytes_rx      bigint not null default 0 check (bytes_rx >= 0),
  bytes_tx      bigint not null default 0 check (bytes_tx >= 0),
  session_count integer not null default 0 check (session_count >= 0),
  updated_at    timestamptz not null default now(),
  primary key (user_email, period_date)
);
alter table public.vpn_usage_counters enable row level security;

drop policy if exists "vpn_usage_owner_select" on public.vpn_usage_counters;
create policy "vpn_usage_owner_select"
  on public.vpn_usage_counters
  for select
  using (lower(user_email) = lower(coalesce(auth.jwt() ->> 'email', '')));

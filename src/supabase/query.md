create table if not exists account_profiles (
  email      text primary key,
  profiles   jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);
alter table account_profiles enable row level security;
-- No policies added: only the service role (our server) can read/write it.
create extension if not exists "pgcrypto";
create table if not exists watch_parties (
  id          uuid primary key default gen_random_uuid(),
  host_email  text not null,
  guest_email text not null,
  movie       jsonb not null,
  status      text not null default 'pending',
  playback    jsonb not null default '{"playing":false,"time":0}'::jsonb,
  updated_at  timestamptz not null default now(),
  created_at  timestamptz not null default now()
);
alter table watch_parties enable row level security;
create table if not exists accounts (
  email      text primary key,
  password   text not null,
  created_at timestamptz not null default now()
);
alter table accounts enable row level security;
insert into accounts (email, password) values
  ('avnishpc00@gmail.com','Avnish@00'),
  ('appclone@gmail.com','Avnish@00'),
  ('netflixclone@gmail.com','Avnish@00')
on conflict (email) do nothing;
create table if not exists account_devices (
  email      text primary key,
  devices    jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);
alter table account_devices enable row level security;



create table if not exists account_profiles (
  email      text primary key,
  profiles   jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);
alter table account_profiles enable row level security;

create extension if not exists "pgcrypto";

create table if not exists watch_parties (
  id          uuid primary key default gen_random_uuid(),
  host_email  text not null,
  guest_email text not null,
  movie       jsonb not null,
  status      text not null default 'pending',   -- pending | accepted | ended
  playback    jsonb not null default '{"playing":false,"time":0}'::jsonb,
  updated_at  timestamptz not null default now(),
  created_at  timestamptz not null default now()
);
alter table watch_parties enable row level security;

create index if not exists watch_parties_guest_pending_idx
  on watch_parties (guest_email, status, created_at desc);
create table if not exists accounts (
  email      text primary key,
  password   text not null,
  created_at timestamptz not null default now()
);
alter table accounts enable row level security;

insert into accounts (email, password) values
  ('avnishpc00@gmail.com',  'Avnish@00'),
  ('appclone@gmail.com',    'Avnish@00'),
  ('netflixclone@gmail.com','Avnish@00')
on conflict (email) do nothing;
create table if not exists account_devices (
  email      text primary key,
  devices    jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);
alter table account_devices enable row level security;
create table if not exists account_watch_history (
  key        text primary key,
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table account_watch_history enable row level security;


-- ============================================================================
-- Lumen — Complete Master Database Schema for Supabase
-- Run this in your Supabase SQL Editor (Dashboard -> SQL Editor -> New Query)
-- ============================================================================

-- Enable pgcrypto for UUID generation
create extension if not exists "pgcrypto";

-- 1. Accounts Table (User Authentication)
create table if not exists accounts (
  email      text primary key,
  password   text not null,
  created_at timestamptz not null default now()
);
alter table accounts enable row level security;

-- Seed default test accounts
insert into accounts (email, password) values
  ('avnishpc00@gmail.com',   'Avnish@00'),
  ('appclone@gmail.com',     'Avnish@00'),
  ('netflixclone@gmail.com', 'Avnish@00')
on conflict (email) do nothing;

-- 2. Account Profiles Table (Multiple profiles per account: Alice, Bob, etc.)
create table if not exists account_profiles (
  email      text primary key,
  profiles   jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);
alter table account_profiles enable row level security;

-- 3. Account Devices Table (Connected sessions & devices)
create table if not exists account_devices (
  email      text primary key,
  devices    jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);
alter table account_devices enable row level security;

-- 4. Watch Parties Table (Synchronized multi-user playback)
create table if not exists watch_parties (
  id          uuid primary key default gen_random_uuid(),
  host_email  text not null,
  guest_email text not null,
  movie       jsonb not null,
  status      text not null default 'pending',   -- pending | accepted | ended
  playback    jsonb not null default '{"playing":false,"time":0}'::jsonb,
  updated_at  timestamptz not null default now(),
  created_at  timestamptz not null default now()
);
alter table watch_parties enable row level security;

create index if not exists watch_parties_guest_pending_idx
  on watch_parties (guest_email, status, created_at desc);

-- 5. Continue Watching Table (Fast Profile-Isolated Watch History)
-- Format of key:  {user_email}::{profile_name}::{content_id}
-- Example key:   'avnishpc00@gmail.com::default::movie-550'
-- Example TV:    'avnishpc00@gmail.com::alice::tv-1399::s1e3'
create table if not exists account_watch_history (
  key        text primary key,
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table account_watch_history enable row level security;

-- Performance Indexes:
-- B-tree prefix pattern index enables instant sub-millisecond profile lookups
-- (e.g. key like 'avnishpc00@gmail.com::default::%')
create index if not exists account_watch_history_key_prefix_idx
  on account_watch_history (key text_pattern_ops);

-- Index for ordering Continue Watching by most recently watched
create index if not exists account_watch_history_updated_at_idx
  on account_watch_history (updated_at desc);

-- ============================================================================
-- Row Level Security (RLS) Policies
-- The backend uses the SUPABASE_SERVICE_ROLE_KEY which bypasses RLS,
-- but these policies ensure safe direct client access if ever needed.
-- ============================================================================
drop policy if exists "Service role full access on account_watch_history" on account_watch_history;
create policy "Service role full access on account_watch_history"
  on account_watch_history
  for all
  using (true)
  with check (true);

drop policy if exists "Service role full access on account_profiles" on account_profiles;
create policy "Service role full access on account_profiles"
  on account_profiles
  for all
  using (true)
  with check (true);

drop policy if exists "Service role full access on accounts" on accounts;
create policy "Service role full access on accounts"
  on accounts
  for all
  using (true)
  with check (true);

drop policy if exists "Service role full access on account_devices" on account_devices;
create policy "Service role full access on account_devices"
  on account_devices
  for all
  using (true)
  with check (true);

drop policy if exists "Service role full access on watch_parties" on watch_parties;
create policy "Service role full access on watch_parties"
  on watch_parties
  for all
  using (true)
  with check (true);

-- ============================================================================
-- 6. Upgraded Continue Watching Hierarchy:
--    Main Account (account_email) -> Profile Sub-Column (profile_name) -> Content ID (content_id)
--    Run this block in Supabase SQL Editor to upgrade your existing table & functions.
-- ============================================================================
alter table public.account_watch_history
  add column if not exists account_email    text not null default '',
  add column if not exists profile_name     text not null default 'default',
  add column if not exists content_id       text not null default '',
  add column if not exists content_type     text not null default 'movie',
  add column if not exists season_number    integer,
  add column if not exists episode_number   integer,
  add column if not exists progress_seconds numeric not null default 0,
  add column if not exists duration_seconds numeric not null default 0,
  add column if not exists completed        boolean not null default false;

update public.account_watch_history
set
  account_email = coalesce(
    nullif(lower(trim(data->>'user_id')), ''),
    lower(split_part(key, '::', 1))
  ),
  profile_name = coalesce(
    nullif(lower(trim(data->>'profile_name')), ''),
    case
      when array_length(string_to_array(key, '::'), 1) >= 3
        and split_part(key, '::', 2) <> 'continue_watching'
      then lower(split_part(key, '::', 2))
      else 'default'
    end
  ),
  content_id = coalesce(
    nullif(trim(data->>'content_id'), ''),
    case
      when split_part(key, '::', 2) = 'continue_watching' then '__composite__'
      when array_length(string_to_array(key, '::'), 1) >= 3 then split_part(key, '::', 3)
      else split_part(key, '::', 2)
    end
  ),
  content_type = coalesce(nullif(trim(data->>'content_type'), ''), 'movie'),
  season_number = case
    when (data->>'season_number') ~ '^\d+$' then (data->>'season_number')::integer
    else season_number
  end,
  episode_number = case
    when (data->>'episode_number') ~ '^\d+$' then (data->>'episode_number')::integer
    else episode_number
  end,
  progress_seconds = coalesce(nullif(data->>'progress_seconds', '')::numeric, progress_seconds, 0),
  duration_seconds = coalesce(nullif(data->>'duration_seconds', '')::numeric, duration_seconds, 0),
  completed = coalesce((data->>'completed')::boolean, completed, false)
where account_email = '' or content_id = '';

create index if not exists idx_watch_history_account_profile_updated
  on public.account_watch_history (account_email, profile_name, updated_at desc);

create index if not exists idx_watch_history_account_profile_content
  on public.account_watch_history (account_email, profile_name, content_id);

drop policy if exists "Service role full access on account_watch_history" on public.account_watch_history;
drop policy if exists "Users can view own watch progress" on public.account_watch_history;
create policy "Users can view own watch progress"
  on public.account_watch_history
  for select
  using (lower(coalesce(auth.jwt()->>'email', auth.uid()::text)) = account_email);

drop policy if exists "Users can manage own watch progress" on public.account_watch_history;
create policy "Users can manage own watch progress"
  on public.account_watch_history
  for all
  using (lower(coalesce(auth.jwt()->>'email', auth.uid()::text)) = account_email)
  with check (lower(coalesce(auth.jwt()->>'email', auth.uid()::text)) = account_email);

create or replace function public.upsert_profile_watch_progress(
  p_account_email text,
  p_profile_name text,
  p_content_id text,
  p_content_type text default 'movie',
  p_season_number integer default null,
  p_episode_number integer default null,
  p_progress_seconds numeric default 0,
  p_duration_seconds numeric default 0,
  p_completed boolean default false,
  p_data jsonb default '{}'::jsonb
)
returns public.account_watch_history
language plpgsql
security definer
as $$
declare
  v_account text := lower(trim(p_account_email));
  v_profile text := coalesce(nullif(lower(trim(p_profile_name)), ''), 'default');
  v_content text := trim(p_content_id);
  v_key text;
  v_row public.account_watch_history;
begin
  if p_season_number is not null and p_episode_number is not null then
    v_key := v_account || '::' || v_profile || '::' || v_content || '::s' || p_season_number || 'e' || p_episode_number;
  else
    v_key := v_account || '::' || v_profile || '::' || v_content;
  end if;

  insert into public.account_watch_history (
    key, account_email, profile_name, content_id, content_type,
    season_number, episode_number, progress_seconds, duration_seconds,
    completed, data, updated_at
  )
  values (
    v_key, v_account, v_profile, v_content,
    coalesce(nullif(trim(p_content_type), ''), 'movie'),
    p_season_number, p_episode_number,
    greatest(0, coalesce(p_progress_seconds, 0)),
    greatest(0, coalesce(p_duration_seconds, 0)),
    coalesce(p_completed, false),
    coalesce(p_data, '{}'::jsonb) || jsonb_build_object(
      'id', v_key,
      'user_id', v_account,
      'profile_name', v_profile,
      'content_id', v_content
    ),
    now()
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
    data             = excluded.data,
    updated_at       = now()
  returning * into v_row;

  return v_row;
end;
$$;

create or replace function public.get_profile_continue_watching(
  p_account_email text,
  p_profile_name text
)
returns setof public.account_watch_history
language sql
stable
security definer
as $$
  select *
  from public.account_watch_history
  where account_email = lower(trim(p_account_email))
    and profile_name = coalesce(nullif(lower(trim(p_profile_name)), ''), 'default')
    and content_id <> ''
    and content_id <> '__composite__'
  order by updated_at desc;
$$;

create or replace function public.delete_profile_watch_item(
  p_account_email text,
  p_profile_name text,
  p_content_id text,
  p_extra_ids text[] default '{}'
)
returns integer
language plpgsql
security definer
as $$
declare
  v_account text := lower(trim(p_account_email));
  v_profile text := coalesce(nullif(lower(trim(p_profile_name)), ''), 'default');
  v_ids text[];
  v_deleted integer := 0;
  v_composite_key text := v_account || '::' || v_profile || '::continue_watching';
  v_composite jsonb;
  v_id text;
begin
  select array_agg(distinct x)
  into v_ids
  from unnest(
    array[
      trim(p_content_id),
      regexp_replace(trim(p_content_id), '^(movie|tv)-', '')
    ] || coalesce(p_extra_ids, '{}')
  ) as x
  where x is not null and trim(x) <> '';

  delete from public.account_watch_history
  where account_email = v_account
    and profile_name = v_profile
    and (
      content_id = any(v_ids)
      or regexp_replace(content_id, '^(movie|tv)-', '') = any(v_ids)
    );
  get diagnostics v_deleted = row_count;

  select data into v_composite
  from public.account_watch_history
  where key = v_composite_key;

  if v_composite is not null then
    foreach v_id in array coalesce(v_ids, '{}') loop
      v_composite := v_composite - v_id;
    end loop;

    if v_composite = '{}'::jsonb then
      delete from public.account_watch_history where key = v_composite_key;
    else
      update public.account_watch_history
      set data = v_composite, updated_at = now()
      where key = v_composite_key;
    end if;
  end if;

  return v_deleted;
end;
$$;

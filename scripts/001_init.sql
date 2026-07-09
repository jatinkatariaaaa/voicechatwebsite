-- Voxly schema: matchmaking pool, rooms, reports
-- All access goes through server routes using the service role key.
-- RLS is enabled with no policies so the anon key cannot touch these tables.

create table if not exists public.waiting_pool (
  id uuid primary key default gen_random_uuid(),
  session_id text not null unique,
  handle text not null,
  mode text not null check (mode in ('voice', 'text')),
  country text not null default 'XX',
  country_wanted text not null default 'ANY',
  interests text[] not null default '{}',
  created_at timestamptz not null default now()
);

create index if not exists waiting_pool_lookup_idx
  on public.waiting_pool (mode, created_at);

create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  mode text not null check (mode in ('voice', 'text')),
  peer_a text not null,
  peer_a_handle text not null,
  peer_a_country text not null default 'XX',
  peer_b text not null,
  peer_b_handle text not null,
  peer_b_country text not null default 'XX',
  shared_interests text[] not null default '{}',
  status text not null default 'active' check (status in ('active', 'ended')),
  created_at timestamptz not null default now(),
  ended_at timestamptz
);

create index if not exists rooms_peer_idx on public.rooms (peer_a, peer_b, status);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  room_id uuid references public.rooms (id) on delete set null,
  reporter_session text not null,
  reported_session text not null,
  reason text not null default 'inappropriate',
  details text,
  created_at timestamptz not null default now()
);

-- Lock everything down: service role bypasses RLS, anon/authenticated get nothing.
alter table public.waiting_pool enable row level security;
alter table public.rooms enable row level security;
alter table public.reports enable row level security;

-- Storage bucket for shared chat images (public read, service-role write)
insert into storage.buckets (id, name, public)
values ('chat-images', 'chat-images', true)
on conflict (id) do nothing;

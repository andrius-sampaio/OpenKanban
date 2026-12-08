-- OpenKanban — schema Supabase (modo nuvem)
-- Execute no SQL Editor do seu projeto Supabase.

create extension if not exists "pgcrypto";

create table if not exists public.boards (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null default 'Sem nome',
  "desc" text not null default '',
  data jsonb not null,
  share_token text unique,
  is_public boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists boards_user_updated_idx on public.boards (user_id, updated_at desc);

alter table public.boards enable row level security;

drop policy if exists "boards_owner_all" on public.boards;
create policy "boards_owner_all" on public.boards
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "boards_public_read" on public.boards;
create policy "boards_public_read" on public.boards
  for select
  using (is_public = true);

create table if not exists public.board_backups (
  id uuid primary key default gen_random_uuid(),
  board_id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  data jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists board_backups_user_idx on public.board_backups (user_id, created_at desc);

alter table public.board_backups enable row level security;

drop policy if exists "backups_owner_all" on public.board_backups;
create policy "backups_owner_all" on public.board_backups
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

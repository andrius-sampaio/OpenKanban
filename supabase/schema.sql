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

-- ---------------------------------------------------------------------------
-- Colaboração (membros, convites, tempo real)
-- ---------------------------------------------------------------------------

create table if not exists public.board_members (
  board_id text not null references public.boards(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('editor','viewer')),
  email text,
  display_name text,
  created_at timestamptz not null default now(),
  primary key (board_id, user_id)
);

create index if not exists board_members_user_idx on public.board_members(user_id);

alter table public.board_members enable row level security;

drop policy if exists "members_read" on public.board_members;
create policy "members_read" on public.board_members
  for select
  using (
    exists (
      select 1 from public.boards b
      where b.id = board_id
        and (
          b.user_id = auth.uid()
          or exists (
            select 1 from public.board_members m
            where m.board_id = b.id and m.user_id = auth.uid()
          )
        )
    )
  );

drop policy if exists "members_owner_write" on public.board_members;
create policy "members_owner_write" on public.board_members
  for all
  using (
    exists (select 1 from public.boards b where b.id = board_id and b.user_id = auth.uid())
  )
  with check (
    exists (select 1 from public.boards b where b.id = board_id and b.user_id = auth.uid())
  );

create table if not exists public.board_invites (
  token text primary key,
  board_id text not null references public.boards(id) on delete cascade,
  role text not null check (role in ('editor','viewer')),
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz
);

create index if not exists board_invites_board_idx on public.board_invites(board_id);

alter table public.board_invites enable row level security;

drop policy if exists "invites_owner_all" on public.board_invites;
create policy "invites_owner_all" on public.board_invites
  for all
  using (
    exists (select 1 from public.boards b where b.id = board_id and b.user_id = auth.uid())
  )
  with check (
    exists (select 1 from public.boards b where b.id = board_id and b.user_id = auth.uid())
  );

drop policy if exists "boards_member_read" on public.boards;
create policy "boards_member_read" on public.boards
  for select
  using (
    exists (
      select 1 from public.board_members m
      where m.board_id = boards.id and m.user_id = auth.uid()
    )
  );

drop policy if exists "boards_editor_update" on public.boards;
create policy "boards_editor_update" on public.boards
  for update
  using (
    exists (
      select 1 from public.board_members m
      where m.board_id = boards.id and m.user_id = auth.uid() and m.role = 'editor'
    )
  )
  with check (
    exists (
      select 1 from public.board_members m
      where m.board_id = boards.id and m.user_id = auth.uid() and m.role = 'editor'
    )
  );

create or replace function public.guard_board_share()
returns trigger
language plpgsql
as $$
begin
  if auth.uid() is not null and auth.uid() <> old.user_id then
    if new.share_token is distinct from old.share_token
       or new.is_public is distinct from old.is_public
       or new.user_id is distinct from old.user_id then
      raise exception 'Apenas o dono pode alterar o compartilhamento';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_board_share on public.boards;
create trigger guard_board_share
  before update on public.boards
  for each row execute function public.guard_board_share();

create or replace function public.accept_board_invite(invite_token text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  inv record;
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'not authenticated';
  end if;
  select * into inv
  from public.board_invites
  where token = invite_token
    and (expires_at is null or expires_at > now());
  if not found then
    raise exception 'invite invalid';
  end if;
  insert into public.board_members (board_id, user_id, role, email, display_name)
  values (
    inv.board_id,
    uid,
    inv.role,
    auth.jwt() ->> 'email',
    coalesce(auth.jwt() -> 'user_metadata' ->> 'full_name', auth.jwt() ->> 'email')
  )
  on conflict (board_id, user_id) do update set role = excluded.role;
  return inv.board_id;
end;
$$;

revoke all on function public.accept_board_invite(text) from public;
grant execute on function public.accept_board_invite(text) to authenticated;

grant select, insert, update, delete on public.board_members to authenticated;
grant select, insert, update, delete on public.board_invites to authenticated;
grant all on public.board_members to service_role;
grant all on public.board_invites to service_role;

do $$
begin
  alter publication supabase_realtime add table public.boards;
exception when duplicate_object then null;
end $$;

-- Funções auxiliares (SECURITY DEFINER) para evitar recursão de RLS.
create or replace function public.is_board_owner(b_id text, u_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (select 1 from public.boards where id = b_id and user_id = u_id);
$$;

create or replace function public.is_board_member(b_id text, u_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (select 1 from public.board_members where board_id = b_id and user_id = u_id);
$$;

create or replace function public.board_role(b_id text, u_id uuid)
returns text
language sql
security definer
stable
set search_path = public
as $$
  select role from public.board_members where board_id = b_id and user_id = u_id;
$$;

revoke all on function public.is_board_owner(text, uuid) from public;
revoke all on function public.is_board_member(text, uuid) from public;
revoke all on function public.board_role(text, uuid) from public;
grant execute on function public.is_board_owner(text, uuid) to authenticated;
grant execute on function public.is_board_member(text, uuid) to authenticated;
grant execute on function public.board_role(text, uuid) to authenticated;

drop policy if exists "boards_member_read" on public.boards;
create policy "boards_member_read" on public.boards
  for select
  using (public.is_board_member(boards.id, auth.uid()));

drop policy if exists "boards_editor_update" on public.boards;
create policy "boards_editor_update" on public.boards
  for update
  using (public.board_role(boards.id, auth.uid()) = 'editor')
  with check (public.board_role(boards.id, auth.uid()) = 'editor');

drop policy if exists "members_read" on public.board_members;
create policy "members_read" on public.board_members
  for select
  using (user_id = auth.uid() or public.is_board_owner(board_id, auth.uid()));

drop policy if exists "members_owner_write" on public.board_members;
create policy "members_owner_write" on public.board_members
  for all
  using (public.is_board_owner(board_id, auth.uid()))
  with check (public.is_board_owner(board_id, auth.uid()));

drop policy if exists "invites_owner_all" on public.board_invites;
create policy "invites_owner_all" on public.board_invites
  for all
  using (public.is_board_owner(board_id, auth.uid()))
  with check (public.is_board_owner(board_id, auth.uid()));

-- Leitura pública via RPC (não expõe a lista de quadros públicos).
drop policy if exists "boards_public_read" on public.boards;

create or replace function public.get_shared_board(share_token_input text)
returns jsonb
language sql
security definer
stable
set search_path = public
as $$
  select data
  from public.boards
  where share_token = share_token_input
    and is_public = true
  limit 1;
$$;

revoke all on function public.get_shared_board(text) from public;
grant execute on function public.get_shared_board(text) to anon, authenticated;

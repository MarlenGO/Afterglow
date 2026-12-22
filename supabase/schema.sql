-- Afterglow: таблицы и правила доступа.
-- Запусти целиком в Supabase → SQL Editor → New query → Run.
-- Скрипт можно запускать повторно: он ничего не ломает.

-- ---------- Профили ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text unique check (username ~ '^[a-z0-9_]{3,24}$'),
  display_name text check (char_length(display_name) <= 40),
  created_at timestamptz not null default now()
);

-- Профиль создаётся сам при первом входе. Имя пользователь задаёт сам (часть почты не показываем).
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id)
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Отметки: оценки, просмотры, статусы, серии ----------
create table if not exists public.entries (
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  kind text not null check (kind in ('movie', 'tv')),
  tmdb_id integer not null,
  rating smallint check (rating between 1 and 10),
  status text,
  notify boolean not null default false,
  data jsonb not null,
  -- Удалённые отметки остаются «надгробием», чтобы удаление дошло до всех устройств.
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, kind, tmdb_id)
);
create index if not exists entries_feed on public.entries (user_id, updated_at desc);
create index if not exists entries_notify on public.entries (kind, tmdb_id) where notify;

-- ---------- Свои списки ----------
create table if not exists public.lists (
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  id text not null,
  name text not null check (char_length(name) between 1 and 60),
  deleted boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- ---------- Друзья ----------
create table if not exists public.friendships (
  requester uuid not null references auth.users (id) on delete cascade default auth.uid(),
  addressee uuid not null references auth.users (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  primary key (requester, addressee),
  check (requester <> addressee)
);

create or replace function public.are_friends(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.friendships f
    where f.status = 'accepted'
      and ((f.requester = a and f.addressee = b) or (f.requester = b and f.addressee = a))
  );
$$;

-- ---------- Правила доступа (RLS) ----------
alter table public.profiles enable row level security;
alter table public.entries enable row level security;
alter table public.lists enable row level security;
alter table public.friendships enable row level security;

-- Профили видят все вошедшие (чтобы найти друга по имени), менять — только свой.
drop policy if exists "profiles read" on public.profiles;
create policy "profiles read" on public.profiles for select to authenticated using (true);
drop policy if exists "profiles update own" on public.profiles;
create policy "profiles update own" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Свои отметки: всё. Отметки друзей: только чтение.
drop policy if exists "entries own" on public.entries;
create policy "entries own" on public.entries for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "entries friends read" on public.entries;
create policy "entries friends read" on public.entries for select to authenticated
  using (public.are_friends((select auth.uid()), user_id));

drop policy if exists "lists own" on public.lists;
create policy "lists own" on public.lists for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "lists friends read" on public.lists;
create policy "lists friends read" on public.lists for select to authenticated
  using (public.are_friends((select auth.uid()), user_id));

-- Заявки: видят оба участника; отправляет только сам; принимает только получатель; удалить может любой из двух.
drop policy if exists "friendships read" on public.friendships;
create policy "friendships read" on public.friendships for select to authenticated
  using ((select auth.uid()) in (requester, addressee));
drop policy if exists "friendships send" on public.friendships;
create policy "friendships send" on public.friendships for insert to authenticated
  with check (requester = (select auth.uid()) and status = 'pending');
drop policy if exists "friendships accept" on public.friendships;
create policy "friendships accept" on public.friendships for update to authenticated
  using (addressee = (select auth.uid())) with check (addressee = (select auth.uid()) and status = 'accepted');
drop policy if exists "friendships remove" on public.friendships;
create policy "friendships remove" on public.friendships for delete to authenticated
  using ((select auth.uid()) in (requester, addressee));

-- Профили тех, кто вошёл до появления этой таблицы.
insert into public.profiles (id)
select id from auth.users
on conflict (id) do nothing;

-- Дальше запусти supabase/access.sql (одобрение, админ, права).

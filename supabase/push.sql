-- Push-уведомления о новых сезонах. Запустить один раз в SQL Editor.

-- Устройства, на которых включены уведомления
create table if not exists public.push_subs (
  endpoint text primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  sub jsonb not null,
  created_at timestamptz not null default now()
);
alter table public.push_subs enable row level security;
drop policy if exists "push_subs own" on public.push_subs;
create policy "push_subs own" on public.push_subs for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and public.is_approved());

-- Какие сезоны пользователь уже видел в уведомлениях (пишет только сервер)
create table if not exists public.season_seen (
  user_id uuid not null references auth.users (id) on delete cascade,
  tmdb_id integer not null,
  announced smallint not null default 0,
  aired smallint not null default 0,
  primary key (user_id, tmdb_id)
);
alter table public.season_seen enable row level security;

grant select, insert, update, delete on public.push_subs to authenticated;
grant select, insert, update, delete on public.push_subs, public.season_seen to service_role;

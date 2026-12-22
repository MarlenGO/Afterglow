-- Afterglow: доступ по одобрению.
-- Новый человек входит по коду из почты и ждёт, пока админ не даст доступ.
-- Запусти целиком в SQL Editor после schema.sql. Можно запускать повторно.

-- ---------- Права для вошедших пользователей ----------
grant usage on schema public to authenticated;
grant select on public.profiles to authenticated;
grant select, insert, update, delete on public.entries, public.lists, public.friendships to authenticated;

-- ---------- Одобрение и админ ----------
alter table public.profiles add column if not exists approved boolean not null default false;
alter table public.profiles add column if not exists is_admin boolean not null default false;

-- Сам себе пользователь может поменять только имя и ник — не одобрение и не админство.
revoke update on public.profiles from authenticated;
grant update (username, display_name) on public.profiles to authenticated;

create or replace function public.is_approved(u uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select approved from public.profiles where id = u), false);
$$;

create or replace function public.is_admin(u uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select is_admin from public.profiles where id = u), false);
$$;

grant execute on function public.are_friends(uuid, uuid), public.is_approved(uuid), public.is_admin(uuid) to authenticated;

-- ---------- Правила: без одобрения — только свой профиль ----------
drop policy if exists "profiles read" on public.profiles;
create policy "profiles read" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or public.is_approved((select auth.uid())));

drop policy if exists "entries own" on public.entries;
create policy "entries own" on public.entries for all to authenticated
  using (user_id = (select auth.uid()) and public.is_approved((select auth.uid())))
  with check (user_id = (select auth.uid()) and public.is_approved((select auth.uid())));
drop policy if exists "entries friends read" on public.entries;
create policy "entries friends read" on public.entries for select to authenticated
  using (public.is_approved((select auth.uid())) and public.are_friends((select auth.uid()), user_id));

drop policy if exists "lists own" on public.lists;
create policy "lists own" on public.lists for all to authenticated
  using (user_id = (select auth.uid()) and public.is_approved((select auth.uid())))
  with check (user_id = (select auth.uid()) and public.is_approved((select auth.uid())));
drop policy if exists "lists friends read" on public.lists;
create policy "lists friends read" on public.lists for select to authenticated
  using (public.is_approved((select auth.uid())) and public.are_friends((select auth.uid()), user_id));

drop policy if exists "friendships read" on public.friendships;
create policy "friendships read" on public.friendships for select to authenticated
  using ((select auth.uid()) in (requester, addressee) and public.is_approved((select auth.uid())));
drop policy if exists "friendships send" on public.friendships;
create policy "friendships send" on public.friendships for insert to authenticated
  with check (requester = (select auth.uid()) and status = 'pending' and public.is_approved((select auth.uid())) and public.is_approved(addressee));
drop policy if exists "friendships accept" on public.friendships;
create policy "friendships accept" on public.friendships for update to authenticated
  using (addressee = (select auth.uid()) and public.is_approved((select auth.uid())))
  with check (addressee = (select auth.uid()) and status = 'accepted');
drop policy if exists "friendships remove" on public.friendships;
create policy "friendships remove" on public.friendships for delete to authenticated
  using ((select auth.uid()) in (requester, addressee));

-- ---------- Админка: список людей с почтой и выдача доступа ----------
create or replace function public.admin_users()
returns table (id uuid, email text, display_name text, username text, approved boolean, is_admin boolean, created_at timestamptz, last_sign_in_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin(auth.uid()) then raise exception 'Только для админа'; end if;
  return query
    select p.id, u.email::text, p.display_name, p.username, p.approved, p.is_admin, p.created_at, u.last_sign_in_at
    from public.profiles p join auth.users u on u.id = p.id
    order by p.approved, p.created_at desc;
end $$;

create or replace function public.admin_set_approved(target uuid, value boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin(auth.uid()) then raise exception 'Только для админа'; end if;
  if target = auth.uid() then raise exception 'Себе доступ менять нельзя'; end if;
  update public.profiles set approved = value where id = target;
end $$;

revoke execute on function public.admin_users(), public.admin_set_approved(uuid, boolean) from public, anon;
grant execute on function public.admin_users(), public.admin_set_approved(uuid, boolean) to authenticated;

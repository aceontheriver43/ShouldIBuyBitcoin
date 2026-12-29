-- Should I Buy Bitcoin? – konta użytkowników (Supabase). Wklej całość w SQL Editor i uruchom. Można uruchomić ponownie.
-- Logowaniem i hasłami zajmuje się Supabase Auth. Tu są: zgody, kopia portfela, lista urządzeń i usuwanie konta.
begin;

-- Czy sesja z tokenu nadal istnieje. Dzięki temu wylogowanie działa od razu, a nie dopiero po wygaśnięciu tokenu.
create or replace function public.session_alive() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from auth.sessions s where s.id = (auth.jwt() ->> 'session_id')::uuid and s.user_id = auth.uid());
$$;

-- ---------- zgody: tylko dopisywane przez serwer ----------
create table if not exists public.consents (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  doc text not null,
  version text not null check (length(version) <= 40),
  accepted_at timestamptz not null default now()
);
create index if not exists consents_user on public.consents (user_id, accepted_at desc);
alter table public.consents enable row level security;
revoke all on public.consents from anon, authenticated;
grant select on public.consents to authenticated;
drop policy if exists "własne zgody" on public.consents;
create policy "własne zgody" on public.consents for select to authenticated using (user_id = (select auth.uid()) and (select public.session_alive()));

create or replace function public.on_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Google: konto powstaje przy pierwszym logowaniu, a strona pyta o zgodę zaraz potem (accept_terms). Bez niej konto znika po 7 dniach.
  if new.raw_app_meta_data ->> 'provider' = 'google' then return new; end if;
  if coalesce(new.raw_user_meta_data ->> 'terms', '') !~ '^\d{4}-\d{2}-\d{2}$' then
    raise exception 'terms_required';
  end if;
  insert into public.consents (user_id, doc, version) values (new.id, 'terms_and_privacy', new.raw_user_meta_data ->> 'terms');
  return new;
end $$;
drop trigger if exists sib_new_user on auth.users;
create trigger sib_new_user after insert on auth.users for each row execute function public.on_new_user();

create or replace function public.accept_terms(p_version text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.session_alive() then raise exception 'login_required'; end if;
  if coalesce(p_version, '') !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'data'; end if;
  if not exists (select 1 from public.consents where user_id = auth.uid() and version = p_version) then
    insert into public.consents (user_id, doc, version) values (auth.uid(), 'terms_and_privacy', p_version);
  end if;
end $$;

-- jak można się zalogować na to konto
create or replace function public.my_login() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('password', coalesce(u.encrypted_password, '') <> '',
    'google', exists (select 1 from auth.identities i where i.user_id = u.id and i.provider = 'google'))
  from auth.users u where u.id = auth.uid() and public.session_alive();
$$;

-- ---------- kopia portfela i ustawień: jedna na konto, zapis tylko przez save_copy ----------
create table if not exists public.user_copies (
  user_id uuid primary key references auth.users(id) on delete cascade,
  rev integer not null,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.user_copies enable row level security;
revoke all on public.user_copies from anon, authenticated;
grant select, delete on public.user_copies to authenticated;
drop policy if exists "własna kopia: odczyt" on public.user_copies;
create policy "własna kopia: odczyt" on public.user_copies for select to authenticated using (user_id = (select auth.uid()) and (select public.session_alive()));
drop policy if exists "własna kopia: usunięcie" on public.user_copies;
create policy "własna kopia: usunięcie" on public.user_copies for delete to authenticated using (user_id = (select auth.uid()) and (select public.session_alive()));

-- p_rev to numer kopii, którą zna urządzenie (0 = brak). Gdy na koncie jest inna, zapis się nie udaje i nic nie ginie.
create or replace function public.save_copy(p_rev integer, p_data jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); r public.user_copies;
begin
  if me is null or not public.session_alive() then raise exception 'login_required'; end if;
  if not exists (select 1 from public.consents where user_id = me) then raise exception 'terms_required'; end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' or p_data = '{}'::jsonb then raise exception 'data'; end if;
  if octet_length(p_data::text) > 262144 then raise exception 'too_big'; end if;
  if exists (select 1 from jsonb_each(p_data) e where jsonb_typeof(e.value) <> 'string'
             or e.key not in ('sib:wp:v1', 'sib:app:dca', 'sib:app:exit', 'sib:mode', 'sib:phase-watch')) then raise exception 'data'; end if;
  if p_rev = 0 then
    insert into public.user_copies (user_id, rev, data) values (me, 1, p_data) on conflict (user_id) do nothing returning * into r;
  else
    update public.user_copies set rev = rev + 1, data = p_data, updated_at = now() where user_id = me and rev = p_rev returning * into r;
  end if;
  if r.user_id is null then raise exception 'conflict'; end if;
  return jsonb_build_object('rev', r.rev, 'updated_at', r.updated_at);
end $$;

-- ---------- testowe Premium: 30 dni od pierwszego logowania, daty ustala tylko baza ----------
create table if not exists public.premium (
  user_id uuid primary key references auth.users(id) on delete cascade,
  started_at timestamptz not null default now(),
  ends_at timestamptz not null default now() + interval '30 days'
);
alter table public.premium enable row level security; -- bez polityk i uprawnień: dostęp tylko przez my_premium
revoke all on public.premium from anon, authenticated;

-- Pierwsze wywołanie zaczyna 30 dni, kolejne tylko je odczytują. Bez zgody na regulamin zwraca null.
create or replace function public.my_premium() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null or not public.session_alive() then raise exception 'login_required'; end if;
  if not exists (select 1 from public.consents where user_id = me) then return null; end if;
  insert into public.premium (user_id) values (me) on conflict (user_id) do nothing;
  return (select jsonb_build_object('started_at', p.started_at, 'ends_at', p.ends_at, 'active', p.ends_at > now()) from public.premium p where p.user_id = me);
end $$;

-- ---------- zalogowane urządzenia ----------
create or replace function public.my_sessions() returns table (id uuid, current boolean, seen timestamptz, ua text)
language sql stable security definer set search_path = '' as $$
  select s.id, s.id = (auth.jwt() ->> 'session_id')::uuid, greatest(s.created_at, s.refreshed_at at time zone 'utc'), left(coalesce(s.user_agent, ''), 200)
  from auth.sessions s where s.user_id = auth.uid() and public.session_alive() order by 3 desc limit 50;
$$;
create or replace function public.revoke_session(p_id uuid) returns void
language sql security definer set search_path = '' as $$
  delete from auth.sessions s where s.id = p_id and s.user_id = auth.uid() and public.session_alive();
$$;

-- ---------- usunięcie konta: tylko w ciągu 5 minut od podania hasła albo logowania przez Google ----------
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.session_alive() then raise exception 'login_required'; end if;
  if not exists (select 1 from jsonb_array_elements(coalesce(auth.jwt() -> 'amr', '[]'::jsonb)) a
                 where a ->> 'method' in ('password', 'oauth') and (a ->> 'timestamp')::bigint > extract(epoch from now()) - 300) then
    raise exception 'password_needed';
  end if;
  delete from auth.users where id = auth.uid(); -- zgody, kopia i sesje znikają razem z kontem
end $$;

revoke all on function public.my_premium(), public.session_alive(), public.save_copy(integer, jsonb), public.my_sessions(), public.revoke_session(uuid), public.delete_my_account(), public.accept_terms(text), public.my_login(), public.on_new_user() from public, anon, authenticated;
grant execute on function public.my_premium(), public.session_alive(), public.save_copy(integer, jsonb), public.my_sessions(), public.revoke_session(uuid), public.delete_my_account(), public.accept_terms(text), public.my_login() to authenticated;

commit;

-- ---------- sprzątanie: konta bez potwierdzonego adresu albo bez zgody znikają po 7 dniach ----------
do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('sib-niepotwierdzone', '17 3 * * *', $c$delete from auth.users u where u.created_at < now() - interval '7 days' and (u.email_confirmed_at is null or not exists (select 1 from public.consents c where c.user_id = u.id))$c$);
  end if;
end $$;

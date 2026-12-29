-- Should I Buy Bitcoin? – powiadomienia push i e-mail o planie użytkownika. Uruchom po konta.sql. Można uruchomić ponownie.
-- Cenę sprawdza i powiadomienia wysyła funkcja supabase/functions/alerts, którą co 5 minut budzi pg_cron.
begin;
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- klucze do podpisywania powiadomień (tworzy je funkcja przy pierwszym uruchomieniu) i hasło dla pg_cron
create table if not exists private.push_config (
  id boolean primary key default true check (id),
  jwk jsonb,
  public_key text,
  cron_secret text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')
);
insert into private.push_config default values on conflict do nothing;

create table if not exists public.alerts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  lang text not null default 'pl' check (lang in ('pl', 'en')),
  plan jsonb not null,
  state jsonb not null default '{}', -- co już wysłano
  updated_at timestamptz not null default now()
);
-- urządzenie jest związane z sesją: wylogowanie (także zdalne) od razu kończy powiadomienia
create table if not exists public.push_devices (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid not null references auth.sessions(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
create index if not exists push_devices_user on public.push_devices (user_id);
create index if not exists push_devices_session on public.push_devices (session_id);
alter table public.alerts add column if not exists mail boolean not null default false;      -- e-mail działa niezależnie od urządzeń
alter table public.alerts add column if not exists unsub uuid not null default gen_random_uuid(); -- wypisanie jednym kliknięciem z listu
-- licznik wysłanych listów: skrzynka jest wspólna z listami z rejestracji, więc alerty mają własny limit
create table if not exists private.mail_log (user_id uuid not null references auth.users(id) on delete cascade, at timestamptz not null default now());
create index if not exists mail_log_at on private.mail_log (at);
create index if not exists mail_log_user on private.mail_log (user_id);
alter table public.alerts enable row level security; -- bez polityk: dostęp tylko przez funkcje niżej
alter table public.push_devices enable row level security;
revoke all on public.alerts, public.push_devices from anon, authenticated;

-- ---------- dla zalogowanego użytkownika ----------
create or replace function public.alerts_state(p_endpoint text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.session_alive() then raise exception 'login_required'; end if;
  return jsonb_build_object('key', (select public_key from private.push_config),
    'here', exists (select 1 from public.push_devices where user_id = auth.uid() and endpoint = p_endpoint),
    'devices', (select count(*) from public.push_devices where user_id = auth.uid()),
    'mail', coalesce((select mail from public.alerts where user_id = auth.uid()), false));
end $$;

create or replace function public.alerts_plan(p_plan jsonb, p_lang text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.session_alive() then raise exception 'login_required'; end if;
  if p_plan is null or jsonb_typeof(p_plan) <> 'object' or octet_length(p_plan::text) > 8000 then raise exception 'data'; end if;
  update public.alerts set plan = p_plan, lang = case when p_lang = 'en' then 'en' else 'pl' end, updated_at = now() where user_id = auth.uid();
end $$;

create or replace function public.alerts_on(p_endpoint text, p_p256dh text, p_auth text, p_plan jsonb, p_lang text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null or not public.session_alive() then raise exception 'login_required'; end if;
  if not exists (select 1 from public.consents where user_id = me) then raise exception 'terms_required'; end if;
  -- tylko serwery push przeglądarek, żeby nie dało się wysyłać żądań pod dowolny adres
  if p_endpoint is null or length(p_endpoint) > 1000 or p_endpoint !~ '^https://([a-z0-9-]+\.)*(googleapis\.com|google\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)/'
     or coalesce(p_p256dh, '') !~ '^[A-Za-z0-9_-]{80,100}$' or coalesce(p_auth, '') !~ '^[A-Za-z0-9_-]{16,30}$' then raise exception 'data'; end if;
  insert into public.push_devices (user_id, session_id, endpoint, p256dh, auth) values (me, (auth.jwt() ->> 'session_id')::uuid, p_endpoint, p_p256dh, p_auth)
    on conflict (endpoint) do update set user_id = excluded.user_id, session_id = excluded.session_id, p256dh = excluded.p256dh, auth = excluded.auth;
  delete from public.push_devices where id in (select id from public.push_devices where user_id = me order by id desc offset 10);
  insert into public.alerts (user_id, plan) values (me, '{}') on conflict (user_id) do nothing;
  perform public.alerts_plan(p_plan, p_lang);
end $$;

create or replace function public.alerts_off(p_endpoint text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.session_alive() then raise exception 'login_required'; end if;
  delete from public.push_devices where user_id = auth.uid() and endpoint = p_endpoint;
  delete from public.alerts a where a.user_id = auth.uid() and not a.mail and not exists (select 1 from public.push_devices d where d.user_id = a.user_id);
end $$;

create or replace function public.alerts_mail(p_on boolean, p_plan jsonb, p_lang text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null or not public.session_alive() then raise exception 'login_required'; end if;
  if p_on is true then
    if not exists (select 1 from public.consents where user_id = me) then raise exception 'terms_required'; end if;
    insert into public.alerts (user_id, plan, mail) values (me, '{}', true) on conflict (user_id) do update set mail = true;
    perform public.alerts_plan(p_plan, p_lang);
  else
    update public.alerts set mail = false where user_id = me;
    delete from public.alerts a where a.user_id = me and not exists (select 1 from public.push_devices d where d.user_id = me);
  end if;
end $$;

-- adres do jednego listu albo null po wyczerpaniu limitu: 10 na osobę i 100 łącznie w ciągu doby
create or replace function private.mail_slot(p_user uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare addr text;
begin
  perform pg_advisory_xact_lock(727001);
  delete from private.mail_log where at < now() - interval '1 day';
  select email into addr from auth.users where id = p_user and email_confirmed_at is not null;
  if addr is null or (select count(*) from private.mail_log) >= 100 or (select count(*) from private.mail_log where user_id = p_user) >= 10 then return null; end if;
  insert into private.mail_log (user_id) values (p_user);
  return addr;
end $$;
revoke all on function private.mail_slot(uuid) from public;

create or replace function public.alerts_mail_test() returns text
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.session_alive() then raise exception 'login_required'; end if;
  if not exists (select 1 from public.alerts where user_id = auth.uid() and mail) then return null; end if;
  return private.mail_slot(auth.uid());
end $$;

-- urządzenie do powiadomienia testowego
create or replace function public.alerts_device(p_endpoint text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.session_alive() then raise exception 'login_required'; end if;
  return (select to_jsonb(d) - 'user_id' - 'session_id' from public.push_devices d where d.user_id = auth.uid() and d.endpoint = p_endpoint);
end $$;

-- ---------- tylko dla funkcji alerts (klucz tajny) ----------
create or replace function public.alerts_batch(p_secret text) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if p_secret is distinct from (select cron_secret from private.push_config) then raise exception 'forbidden'; end if;
  delete from public.alerts a where not a.mail and not exists (select 1 from public.push_devices d where d.user_id = a.user_id);
  return jsonb_build_object('jwk', (select jwk from private.push_config), 'rows', coalesce((select jsonb_agg(jsonb_build_object('user_id', a.user_id, 'lang', a.lang, 'plan', a.plan, 'state', a.state, 'mail', a.mail, 'unsub', a.unsub,
    'devices', (select jsonb_agg(to_jsonb(d) - 'user_id' - 'session_id') from public.push_devices d where d.user_id = a.user_id))) from public.alerts a), '[]'));
end $$;
create or replace function public.alerts_jwk() returns jsonb language sql stable security definer set search_path = '' as $$ select jwk from private.push_config $$;
create or replace function public.alerts_keys(p_jwk jsonb, p_public text) returns void
language sql security definer set search_path = '' as $$ update private.push_config set jwk = p_jwk, public_key = p_public where jwk is null $$;
create or replace function public.alerts_sent(p_user uuid, p_state jsonb) returns void
language sql security definer set search_path = '' as $$ update public.alerts set state = p_state where user_id = p_user $$;
create or replace function public.alerts_gone(p_id bigint) returns void
language sql security definer set search_path = '' as $$ delete from public.push_devices where id = p_id $$;
create or replace function public.alerts_mail_slot(p_user uuid) returns text language sql security definer set search_path = '' as $$ select private.mail_slot(p_user) $$;
create or replace function public.alerts_unsub(p_token uuid) returns void
language sql security definer set search_path = '' as $$ update public.alerts set mail = false where unsub = p_token $$;

revoke all on function public.alerts_mail(boolean, jsonb, text), public.alerts_mail_test(), public.alerts_mail_slot(uuid), public.alerts_unsub(uuid) from public, anon, authenticated;
grant execute on function public.alerts_mail(boolean, jsonb, text), public.alerts_mail_test() to authenticated;
grant execute on function public.alerts_mail_slot(uuid), public.alerts_unsub(uuid) to service_role;
revoke all on function public.alerts_state(text), public.alerts_plan(jsonb, text), public.alerts_on(text, text, text, jsonb, text), public.alerts_off(text), public.alerts_device(text),
  public.alerts_batch(text), public.alerts_jwk(), public.alerts_keys(jsonb, text), public.alerts_sent(uuid, jsonb), public.alerts_gone(bigint) from public, anon, authenticated;
grant execute on function public.alerts_state(text), public.alerts_plan(jsonb, text), public.alerts_on(text, text, text, jsonb, text), public.alerts_off(text), public.alerts_device(text) to authenticated;
grant execute on function public.alerts_batch(text), public.alerts_jwk(), public.alerts_keys(jsonb, text), public.alerts_sent(uuid, jsonb), public.alerts_gone(bigint) to service_role;
commit;

-- ---------- budzik co 5 minut; bez włączonych alertów nic nie robi ----------
do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_net') and exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_net;
    perform cron.schedule('sib-powiadomienia', '*/5 * * * *', $c$select net.http_post(url := 'https://uyircvfkoihumvpayvxv.supabase.co/functions/v1/alerts', headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron', (select cron_secret from private.push_config)), body := '{}'::jsonb, timeout_milliseconds := 60000) where exists (select 1 from public.alerts)$c$);
  end if;
end $$;

-- Should I Buy Bitcoin? – raport „Trafność ekspertów”, tylko dla Premium. Uruchom po konta.sql. Można uruchomić ponownie.
-- Repozytorium jest publiczne, dlatego samych raportów tu nie ma. Jak je wgrać: URUCHOMIENIE.md, punkt 6.
begin;
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.expert_reports (
  as_of date primary key,
  data jsonb not null check (jsonb_typeof(data -> 'experts') = 'array'),
  published_at timestamptz not null default now()
);
alter table private.expert_reports enable row level security; -- bez polityk: dostęp tylko przez expert_report
revoke all on private.expert_reports from public, anon, authenticated;

create or replace function public.expert_report() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.session_alive() then raise exception 'login_required'; end if;
  if not exists (select 1 from public.premium where user_id = auth.uid() and ends_at > now()) then raise exception 'premium_required'; end if;
  return (select data from private.expert_reports order by as_of desc limit 1);
end $$;
revoke all on function public.expert_report() from public, anon, authenticated;
grant execute on function public.expert_report() to authenticated;
commit;

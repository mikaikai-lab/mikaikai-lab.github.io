create schema if not exists mikaikai_internal;
revoke all on schema mikaikai_internal from public, anon, authenticated;
create table public.research_guest_opinion_votes (
  browser_token uuid primary key,
  choice text not null check (choice in ('believe','unsure','skeptic')),
  created_at timestamptz not null default now()
);
alter table public.research_guest_opinion_votes enable row level security;
revoke all privileges on table public.research_guest_opinion_votes from public, anon, authenticated;
grant insert (browser_token,choice) on public.research_guest_opinion_votes to anon,authenticated;
create policy guest_opinion_insert on public.research_guest_opinion_votes for insert to anon,authenticated with check (true);
create table public.research_guest_opinion_totals (
  choice text primary key check (choice in ('believe','unsure','skeptic')),
  votes bigint not null default 0 check (votes >= 0)
);
insert into public.research_guest_opinion_totals(choice) values ('believe'),('unsure'),('skeptic');
alter table public.research_guest_opinion_totals enable row level security;
revoke all privileges on table public.research_guest_opinion_totals from public,anon,authenticated;
grant select on public.research_guest_opinion_totals to anon,authenticated;
create policy guest_opinion_read on public.research_guest_opinion_totals for select to anon,authenticated using (true);
create table mikaikai_internal.guest_opinion_limit (
  id boolean primary key default true check(id),
  minute_bucket timestamptz not null, minute_count integer not null,
  day_bucket date not null, day_count integer not null
);
alter table mikaikai_internal.guest_opinion_limit enable row level security;
revoke all on table mikaikai_internal.guest_opinion_limit from public,anon,authenticated;
insert into mikaikai_internal.guest_opinion_limit values (true, date_trunc('minute',now()),0,(now() at time zone 'Asia/Tokyo')::date,0);
create function mikaikai_internal.count_guest_opinion() returns trigger language plpgsql security definer set search_path='' as $fn$
declare
  m timestamptz := pg_catalog.date_trunc('minute',statement_timestamp());
  d date := (statement_timestamp() at time zone 'Asia/Tokyo')::date;
begin
  update mikaikai_internal.guest_opinion_limit
  set minute_count=case when minute_bucket=m then minute_count+1 else 1 end,
      minute_bucket=m,
      day_count=case when day_bucket=d then day_count+1 else 1 end,
      day_bucket=d
  where id=true and (minute_bucket<>m or minute_count<40)
    and (day_bucket<>d or day_count<1000);
  if not found then raise exception 'guest opinion temporarily limited' using errcode='P0001'; end if;
  update public.research_guest_opinion_totals set votes=votes+1 where choice=new.choice;
  return new;
end
$fn$;
revoke all on function mikaikai_internal.count_guest_opinion() from public,anon,authenticated;
create trigger guest_opinion_count after insert on public.research_guest_opinion_votes for each row execute function mikaikai_internal.count_guest_opinion();

create schema if not exists research_private;
revoke all on schema research_private from public;
grant usage on schema research_private to anon, authenticated;

-- The owner assigns these permissions in Supabase, outside the public API.
create table research_private.moderators (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table research_private.moderators enable row level security;

create function research_private.is_moderator() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from research_private.moderators m
    join auth.users u on u.id = m.user_id
    join auth.sessions s on s.user_id = m.user_id
    where m.user_id = (select auth.uid())
      and u.email_confirmed_at is not null
      and (u.banned_until is null or u.banned_until < now())
      and s.id::text = (select auth.jwt() ->> 'session_id')
  );
$$;
revoke all on function research_private.is_moderator() from public;
grant execute on function research_private.is_moderator() to authenticated;

create function public.research_is_moderator() returns boolean
language sql stable security invoker set search_path = ''
as $$ select research_private.is_moderator() $$;
revoke all on function public.research_is_moderator() from public, anon, authenticated;
grant execute on function public.research_is_moderator() to authenticated;

create function research_private.is_verified_member() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from auth.users
    where id = (select auth.uid()) and email_confirmed_at is not null
      and not is_anonymous
      and (banned_until is null or banned_until < now())
  );
$$;
revoke all on function research_private.is_verified_member() from public;
grant execute on function research_private.is_verified_member() to authenticated;

create function research_private.visible_parent(target uuid, article text) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.research_comments
    where id = target and article_id = article and parent_id is null and status = 'published'
  );
$$;
revoke all on function research_private.visible_parent(uuid, text) from public;
grant execute on function research_private.visible_parent(uuid, text) to anon, authenticated;

alter table public.research_profiles
  add constraint research_profiles_reserved_name
  check (nickname !~* '(主任研究員|運営|管理者)|^[aａ][iｉ]$');
alter table public.research_comments
  add column is_ai boolean not null default false,
  add constraint research_article_id_format check (article_id ~ '^(FILE-[0-9]{6,}|sample-[0-9]+)$');
create unique index research_one_ai_reply
  on public.research_comments(parent_id) where is_ai;

alter policy profiles_insert on public.research_profiles to authenticated
  with check (id = (select auth.uid()) and (select research_private.is_verified_member()));
alter policy profiles_update on public.research_profiles to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()) and (select research_private.is_verified_member()));

alter policy comments_read on public.research_comments to anon, authenticated
  using ((status = 'published' and (parent_id is null or research_private.visible_parent(parent_id, article_id)))
     or (author_id = (select auth.uid()) and status = 'pending'));
alter policy comments_insert on public.research_comments to authenticated
  with check (author_id = (select auth.uid()) and status = 'pending' and not is_ai
    and (select research_private.is_verified_member()));
create policy research_moderators_read_comments on public.research_comments
  for select to authenticated using ((select research_private.is_moderator()));
grant update (status) on public.research_comments to authenticated;
create policy research_moderators_moderate on public.research_comments
  for update to authenticated using ((select research_private.is_moderator()))
  with check ((select research_private.is_moderator()) and status in ('published', 'hidden')
    and (status = 'hidden' or parent_id is null or research_private.visible_parent(parent_id, article_id)));

-- Only the reaction's author can read the individual row. Public totals are computed separately.
revoke select on public.research_reactions from anon;
alter policy reactions_read on public.research_reactions to authenticated
  using (user_id = (select auth.uid()));
alter policy reactions_insert on public.research_reactions to authenticated
  with check (user_id = (select auth.uid()) and (select research_private.is_verified_member())
    and exists (
      select 1 from public.research_comments c where c.id = comment_id and c.status = 'published'
        and (c.parent_id is null or research_private.visible_parent(c.parent_id, c.article_id))
    ));
alter policy reports_insert on public.research_reports to authenticated
  with check (reporter_id = (select auth.uid()) and (select research_private.is_verified_member())
    and exists (
      select 1 from public.research_comments c where c.id = comment_id and c.status = 'published'
        and (c.parent_id is null or research_private.visible_parent(c.parent_id, c.article_id))
    ));
grant select (comment_id, reason, created_at) on public.research_reports to authenticated;
create policy research_moderators_read_reports on public.research_reports
  for select to authenticated using ((select research_private.is_moderator()));
alter table public.research_reports add column resolved boolean not null default false;
grant select (resolved), update (resolved) on public.research_reports to authenticated;
create policy research_moderators_resolve_reports on public.research_reports
  for update to authenticated using ((select research_private.is_moderator()))
  with check ((select research_private.is_moderator()) and resolved);

create function research_private.reaction_totals(comment_ids uuid[])
returns table (comment_id uuid, total integer)
language sql stable security definer set search_path = ''
as $$
  select r.comment_id, count(*)::integer
  from public.research_reactions r join public.research_comments c on c.id = r.comment_id
  where cardinality(comment_ids) <= 200 and c.id = any(comment_ids) and c.status = 'published'
    and (c.parent_id is null or research_private.visible_parent(c.parent_id, c.article_id))
  group by r.comment_id;
$$;
revoke all on function research_private.reaction_totals(uuid[]) from public;
grant execute on function research_private.reaction_totals(uuid[]) to anon, authenticated;

create function public.research_reaction_totals(comment_ids uuid[])
returns table (comment_id uuid, total integer)
language sql stable security invoker set search_path = ''
as $$ select * from research_private.reaction_totals(comment_ids) $$;
revoke all on function public.research_reaction_totals(uuid[]) from public, anon, authenticated;
grant execute on function public.research_reaction_totals(uuid[]) to anon, authenticated;

create function research_private.check_comment_insert() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.parent_id is not null and not research_private.visible_parent(new.parent_id, new.article_id) then
    raise exception 'RESEARCH_INVALID_PARENT' using errcode = '23514';
  end if;
  if new.is_ai then
    if new.parent_id is null then
      raise exception 'RESEARCH_INVALID_PARENT' using errcode = '23514';
    end if;
    return new;
  end if;
  perform pg_advisory_xact_lock(hashtextextended('research comments ' || new.author_id::text, 0));
  if exists (select 1 from public.research_comments
      where author_id = new.author_id and created_at > clock_timestamp() - interval '30 seconds')
    or (select count(*) from public.research_comments
      where author_id = new.author_id and created_at > clock_timestamp() - interval '1 day') >= 20 then
    raise exception 'RESEARCH_COMMENT_RATE' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function research_private.check_comment_insert() from public;
create trigger research_check_comment_insert before insert on public.research_comments
for each row execute function research_private.check_comment_insert();

create function research_private.check_report_insert() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('research reports ' || new.reporter_id::text, 0));
  if (select count(*) from public.research_reports
      where reporter_id = new.reporter_id and created_at > clock_timestamp() - interval '1 day') >= 10 then
    raise exception 'RESEARCH_REPORT_RATE' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function research_private.check_report_insert() from public;
create trigger research_check_report_insert before insert on public.research_reports
for each row execute function research_private.check_report_insert();

create index research_comments_recent_author on public.research_comments (author_id, created_at desc);
create index research_comments_pending_queue on public.research_comments (created_at, id) where status = 'pending';
create index research_reports_recent_reporter on public.research_reports (reporter_id, created_at desc);
create index research_reports_open_queue on public.research_reports (created_at, comment_id) where not resolved;

revoke execute on function public.rls_auto_enable() from public, anon, authenticated;

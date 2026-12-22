create or replace function research_private.visible_parent(target uuid, article text) returns boolean
language sql stable security definer set search_path = ''
as $$
  with recursive ancestors as (
    select c.id, c.parent_id, 0 as hops
    from public.research_comments as c
    where c.id = target and c.article_id = article and c.status = 'published'
    union all
    select parent.id, parent.parent_id, child.hops + 1
    from ancestors as child
    join public.research_comments as parent on parent.id = child.parent_id
    where parent.article_id = article and parent.status = 'published'
      -- A reply is allowed when its parent is at level five or shallower.
      and child.hops < 5
  )
  select exists (select 1 from ancestors where parent_id is null);
$$;

create or replace function research_private.check_comment_insert() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.parent_id is not null and not research_private.visible_parent(new.parent_id, new.article_id) then
    raise exception 'RESEARCH_INVALID_PARENT' using errcode = '23514';
  end if;
  if new.is_ai then
    if not exists (
      select 1 from public.research_comments
      where id = new.parent_id and article_id = new.article_id and not is_ai
    ) then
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

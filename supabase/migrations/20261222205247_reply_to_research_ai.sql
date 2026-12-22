create or replace function research_private.visible_parent(target uuid, article text) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.research_comments as parent
    where parent.id = target and parent.article_id = article and parent.status = 'published'
      and (parent.parent_id is null or (parent.is_ai and exists (
        select 1 from public.research_comments as root
        where root.id = parent.parent_id and root.article_id = article
          and root.parent_id is null and root.status = 'published'
      )))
  );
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
      where id = new.parent_id and article_id = new.article_id and parent_id is null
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

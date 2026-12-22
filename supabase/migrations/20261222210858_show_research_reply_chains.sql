create or replace function research_private.visible_parent(target uuid, article text) returns boolean
language sql stable security definer set search_path = ''
as $$
  with recursive ancestors as (
    select c.id, c.parent_id from public.research_comments as c
    where c.id = target and c.article_id = article and c.status = 'published'
    union
    select parent.id, parent.parent_id
    from ancestors as child
    join public.research_comments as parent on parent.id = child.parent_id
    where parent.article_id = article and parent.status = 'published'
  )
  select exists (select 1 from ancestors where parent_id is null);
$$;

create function public.research_reply_parents(parent_ids uuid[])
returns table (parent_id uuid)
language sql stable security invoker set search_path = ''
as $$
  select requested.id
  from (select distinct unnest(parent_ids) as id) as requested
  where cardinality(parent_ids) <= 25 and exists (
    select 1 from public.research_comments as child
    where child.parent_id = requested.id
      and (child.status = 'published' or (child.status = 'pending' and child.author_id = (select auth.uid())))
  );
$$;

revoke all on function public.research_reply_parents(uuid[]) from public, anon, authenticated;
grant execute on function public.research_reply_parents(uuid[]) to anon, authenticated;

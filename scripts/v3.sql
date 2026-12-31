-- Versioned migration. Apply once only. No writes to existing tables.
create schema lab3;
revoke all on schema lab3 from public, anon, authenticated;
grant usage on schema lab3 to anon, authenticated;
create table lab3.ballot(
 member uuid not null references auth.users on delete cascade,
 period date not null, kind text not null check(kind in ('day','week')),
 choice integer not null check(choice between 0 and 2),
 primary key(member,period,kind)
);
create index ballot_period on lab3.ballot(period,kind);
create table lab3.story(
 id uuid primary key default gen_random_uuid(), member uuid not null references auth.users on delete cascade,
 topic integer not null check(topic between 0 and 10), region integer not null check(region between 0 and 47),
 body text not null check(char_length(btrim(body)) between 20 and 1200), image text,
 stamp timestamptz not null default now(), state text not null default 'pending' check(state in ('pending','hidden','published'))
);
create index story_member on lab3.story(member,stamp);
create index story_state on lab3.story(state,stamp);
create table lab3.flags(
 id uuid references lab3.story on delete cascade, member uuid references auth.users on delete cascade,
 primary key(id,member)
);
alter table lab3.story enable row level security;
alter table lab3.ballot enable row level security;
alter table lab3.flags enable row level security;
revoke all on all tables in schema lab3 from public, anon, authenticated;

create function lab3.run(op text, p jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid(); d date:=(now() at time zone 'Asia/Tokyo')::date;
 w date:=date_trunc('week',d::timestamp)::date; m date:=date_trunc('month',d::timestamp)::date;
 mod_ok boolean:=false; tid uuid; img text; msg text; outp jsonb;
begin
 if op='report' then
  return jsonb_build_object('today',d,'monday',w,
   'totals',(select coalesce(jsonb_agg(t),'[]') from
    (select period,kind,choice,count(*) as n,bool_or(member=u) as mine from lab3.ballot
     where period>=least(d-1,w-7,m) group by period,kind,choice) t),
   'popular',(select coalesce(jsonb_agg(t),'[]') from
    (select article_id as id,count(*) as n from public.research_comments
     where status='published' and not is_ai and parent_id is null and article_id<>'FILE-000016'
     and created_at >= (w::timestamp at time zone 'Asia/Tokyo')
     group by article_id order by n desc,article_id limit 5) t),
   'monthVotes',(select count(*) from lab3.ballot where period>=m and kind='day'),
   'monthStories',(select count(*) from lab3.story where state='published' and stamp>=(m::timestamp at time zone 'Asia/Tokyo')));
 end if;
 if op not in ('public','image') then
  if u is null or not research_private.is_verified_member() then raise exception 'login required'; end if;
 end if;
 if op='vote' then
  if p->>'kind' is null or p->>'kind' not in ('day','week') or (p->>'period')::date is distinct from
    (case when p->>'kind'='day' then d else w end) then raise exception 'period changed'; end if;
  insert into lab3.ballot values(u,(p->>'period')::date,p->>'kind',(p->>'choice')::integer)
    on conflict(member,period,kind) do update set choice=excluded.choice;
  return 'true'::jsonb;
 end if;
 if op='submit' then
  msg:=btrim(p->>'body');img:=nullif(p->>'image','');
  if (p->>'consent') is distinct from 'yes' or msg ~* '(https?://|www\.|@|[0-9０-９]{5}|[0-9０-９]+丁目)' then raise exception 'check content'; end if;
  if img is not null and (octet_length(img)>68000 or img !~ '^/9j/[A-Za-z0-9+/]+={0,2}$' or
    position('Exif'::bytea in decode(img,'base64'))>0 or right(encode(decode(img,'base64'),'hex'),4)<>'ffd9') then raise exception 'image rejected'; end if;
  perform pg_advisory_xact_lock(7300391901);
  if exists(select from lab3.story where member=u and (body=msg or stamp>now()-interval '24 hours'))
    or (select count(*) from lab3.story)>=1000 then raise exception 'limit'; end if;
  insert into lab3.story(member,topic,region,body,image) values(u,(p->>'topic')::integer,(p->>'region')::integer,msg,img);
  return 'true'::jsonb;
 end if;
 mod_ok:=coalesce(research_private.is_moderator(),false);
 if op='mine' then
  return jsonb_build_object('votes',(select count(*) from lab3.ballot where member=u),
   'published',(select count(*) from lab3.story where member=u and state='published'),
   'moderator',mod_ok,'number',substr(md5('mikaikai-card'||u::text),1,10));
 end if;
 if op in ('public','personal','queue') then
  if op='queue' and not mod_ok then raise exception 'moderator only'; end if;
  select coalesce(jsonb_agg(t),'[]') into outp from
   (select s.id,topic,region,body,state,image is not null as photo,
    case when op='queue' then (select count(*) from lab3.flags f where f.id=s.id) end as flags
    from lab3.story s where (op='public' and state='published' and (p->>'region' is null or region=(p->>'region')::integer))
      or (op='personal' and member=u) or (op='queue' and mod_ok and (state='pending' or exists(select from lab3.flags f where f.id=s.id)))
    order by stamp desc,s.id limit 20 offset greatest(0,least(1000,coalesce((p->>'offset')::integer,0)))) t;
  return outp;
 end if;
 tid:=(p->>'id')::uuid;
 if op='image' then
  return (select to_jsonb(image) from lab3.story where id=tid and (state='published' or member=u or mod_ok));
 elsif op='withdraw' then
  delete from lab3.story where id=tid and member=u;
 elsif op='flag' then
  insert into lab3.flags select tid,u where exists(select from lab3.story where id=tid and state='published') on conflict do nothing;
 elsif op in ('published','hidden') and mod_ok then
  update lab3.story set state=op where id=tid;
  if not found then raise exception 'missing'; end if;
  delete from lab3.flags where id=tid;
 else raise exception 'denied';
 end if;
 return 'true'::jsonb;
end $$;
revoke all on function lab3.run(text,jsonb) from public, anon, authenticated;
grant execute on function lab3.run(text,jsonb) to anon, authenticated;
create function public.research_v3(op text,p jsonb default '{}'::jsonb) returns jsonb
 language sql security invoker set search_path='' as $$ select lab3.run(op,p) $$;
revoke all on function public.research_v3(text,jsonb) from public, anon, authenticated;
grant execute on function public.research_v3(text,jsonb) to anon, authenticated;

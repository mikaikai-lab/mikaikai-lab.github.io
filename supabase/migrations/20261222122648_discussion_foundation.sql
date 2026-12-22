create table public.research_profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 nickname text not null check (char_length(trim(nickname)) between 1 and 40),
 created_at timestamptz not null default now()
);
create table public.research_comments (
 id uuid primary key default gen_random_uuid(),
 article_id text not null check (char_length(article_id) between 1 and 120),
 author_id uuid not null references public.research_profiles(id) on delete cascade,
 parent_id uuid,
 body text not null check (char_length(trim(body)) between 1 and 2000),
 created_at timestamptz not null default now(),
 status text not null default 'pending' check(status in ('pending','published','hidden')),
 unique(id,article_id),
 foreign key(parent_id,article_id) references public.research_comments(id,article_id) on delete cascade
);
create index on public.research_comments(article_id,created_at);
create index on public.research_comments(author_id);
create index on public.research_comments(parent_id);
create table public.research_reactions (
 comment_id uuid references public.research_comments(id) on delete cascade,
 user_id uuid references public.research_profiles(id) on delete cascade,
 primary key(comment_id,user_id)
);
create table public.research_reports (
 comment_id uuid references public.research_comments(id) on delete cascade,
 reporter_id uuid references public.research_profiles(id) on delete cascade,
 reason text not null check(char_length(trim(reason)) between 1 and 500),
 created_at timestamptz not null default now(),
 primary key(comment_id,reporter_id)
);
alter table public.research_profiles enable row level security;
alter table public.research_comments enable row level security;
alter table public.research_reactions enable row level security;
alter table public.research_reports enable row level security;
revoke all on public.research_profiles,public.research_comments,public.research_reactions,public.research_reports from public,anon,authenticated;
grant select on public.research_profiles,public.research_comments,public.research_reactions to anon,authenticated;
grant insert(id,nickname),update(nickname) on public.research_profiles to authenticated;
grant insert(article_id,author_id,parent_id,body) on public.research_comments to authenticated;
grant insert,delete on public.research_reactions to authenticated;
grant insert(comment_id,reporter_id,reason) on public.research_reports to authenticated;
create policy profiles_read on public.research_profiles for select using(true);
create policy profiles_insert on public.research_profiles for insert to authenticated with check(id=(select auth.uid()));
create policy profiles_update on public.research_profiles for update to authenticated using(id=(select auth.uid())) with check(id=(select auth.uid()));
create policy comments_read on public.research_comments for select using(status='published' or (author_id=(select auth.uid()) and status='pending'));
create policy comments_insert on public.research_comments for insert to authenticated with check(author_id=(select auth.uid()) and status='pending');
create policy reactions_read on public.research_reactions for select using(exists(select 1 from public.research_comments c where c.id=comment_id and c.status='published'));
create policy reactions_insert on public.research_reactions for insert to authenticated with check(user_id=(select auth.uid()) and exists(select 1 from public.research_comments c where c.id=comment_id and c.status='published'));
create policy reactions_delete on public.research_reactions for delete to authenticated using(user_id=(select auth.uid()));
create policy reports_insert on public.research_reports for insert to authenticated with check(reporter_id=(select auth.uid()) and exists(select 1 from public.research_comments c where c.id=comment_id and c.status='published'));


create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

create table research_private.ai_settings (
  singleton boolean primary key default true check (singleton),
  enabled boolean not null default false
);
insert into research_private.ai_settings default values;
alter table research_private.ai_settings enable row level security;

create table research_private.ai_jobs (
  comment_id uuid primary key references public.research_comments(id) on delete cascade,
  attempts integer not null check (attempts between 1 and 2),
  attempted_at timestamptz not null default now(),
  lease uuid not null default gen_random_uuid(),
  completed_at timestamptz
);
alter table research_private.ai_jobs enable row level security;

alter table public.research_comments alter column author_id drop not null;
alter table public.research_comments
  add column ai_requested boolean not null default false,
  add constraint research_ai_author check (
    (is_ai and author_id is null and parent_id is not null and not ai_requested)
    or (not is_ai and author_id is not null and (not ai_requested or parent_id is null))
  );
grant insert (ai_requested) on public.research_comments to authenticated;

create function research_private.ai_enabled() returns boolean
language sql stable security definer set search_path = ''
as $$ select enabled from research_private.ai_settings where singleton $$;
revoke all on function research_private.ai_enabled() from public;
grant execute on function research_private.ai_enabled() to anon, authenticated;

create function public.research_ai_enabled() returns boolean
language sql stable security invoker set search_path = ''
as $$ select research_private.ai_enabled() $$;
revoke all on function public.research_ai_enabled() from public, anon, authenticated;
grant execute on function public.research_ai_enabled() to anon, authenticated;

alter policy comments_insert on public.research_comments to authenticated
  with check (
    author_id = (select auth.uid()) and status = 'pending' and not is_ai
    and (select research_private.is_verified_member())
    and (not ai_requested or (select research_private.ai_enabled()))
  );

-- A narrow internal bearer is generated inside the database. No value leaves Vault except to the worker.
select vault.create_secret(
  encode(extensions.gen_random_bytes(32), 'hex'),
  'research_ai_worker_token',
  'Authorizes only scheduled research AI requests'
);

create function public.research_ai_verify_worker(candidate text) returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((
    select extensions.digest(s.decrypted_secret, 'sha256') = extensions.digest(candidate, 'sha256')
    from vault.decrypted_secrets s
    where s.name = 'research_ai_worker_token'
  ), false) and candidate ~ '^[a-f0-9]{64}$';
$$;
revoke all on function public.research_ai_verify_worker(text) from public, anon, authenticated;
grant execute on function public.research_ai_verify_worker(text) to service_role;

create function public.research_ai_claim()
returns table (comment_id uuid, article_id text, quote text, lease uuid)
language plpgsql security definer set search_path = ''
as $$
declare selected_id uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended('research AI worker queue', 0));
  if not research_private.ai_enabled()
    or (select count(*) from research_private.ai_jobs where attempted_at > now() - interval '1 day') >= 10 then
    return;
  end if;

  select c.id into selected_id
  from public.research_comments c
  left join research_private.ai_jobs j on j.comment_id = c.id
  where c.ai_requested and c.status = 'published' and c.parent_id is null and not c.is_ai
    and c.created_at > now() - interval '30 days'
    and (j.comment_id is null or (j.completed_at is null and j.attempts < 2 and j.attempted_at < now() - interval '1 hour'))
    and not exists (select 1 from public.research_reports r where r.comment_id = c.id and not r.resolved)
    and not exists (select 1 from public.research_comments bot where bot.parent_id = c.id and bot.is_ai)
  order by c.created_at, c.id
  limit 1;

  if selected_id is null then return; end if;

  insert into research_private.ai_jobs as j (comment_id, attempts)
  values (selected_id, 1)
  on conflict on constraint ai_jobs_pkey do update
    set attempts = j.attempts + 1, attempted_at = now(), lease = gen_random_uuid();

  return query
    select c.id, c.article_id, left(c.body, 1100), j.lease
    from public.research_comments c
    join research_private.ai_jobs j on j.comment_id = c.id
    where c.id = selected_id;
end;
$$;
revoke all on function public.research_ai_claim() from public, anon, authenticated;
grant execute on function public.research_ai_claim() to service_role;

create function public.research_ai_finish(target uuid, job_lease uuid, reply text)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare article text;
begin
  if not research_private.ai_enabled() then return false; end if;
  update research_private.ai_jobs
  set completed_at = now()
  where comment_id = target and lease = job_lease and completed_at is null
    and attempted_at > now() - interval '5 minutes';
  if not found or reply is null then return false; end if;

  select c.article_id into article
  from public.research_comments c
  where c.id = target and c.ai_requested and c.status = 'published'
    and c.parent_id is null and not c.is_ai
    and not exists (select 1 from public.research_reports r where r.comment_id = c.id and not r.resolved)
  for no key update;

  if article is null or char_length(trim(reply)) not between 10 and 220 then return false; end if;
  insert into public.research_comments (article_id, parent_id, body, status, is_ai)
  values (article, target, trim(reply), 'published', true)
  on conflict do nothing;
  return found;
end;
$$;
revoke all on function public.research_ai_finish(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.research_ai_finish(uuid, uuid, text) to service_role;

create index research_ai_pending_idx on public.research_comments (created_at, id)
where ai_requested and status = 'published';

create function research_private.run_ai_worker(check_only boolean default false)
returns bigint language plpgsql set search_path = ''
as $$
declare bearer text;
begin
  if not check_only and (not research_private.ai_enabled() or not exists (
    select 1 from public.research_comments c
    left join research_private.ai_jobs j on j.comment_id = c.id
    where c.ai_requested and c.status = 'published'
      and c.created_at > now() - interval '30 days'
      and (j.comment_id is null or
        (j.completed_at is null and j.attempts < 2 and j.attempted_at < now() - interval '1 hour'))
      and not exists (select 1 from public.research_reports r where r.comment_id = c.id and not r.resolved)
  )) then return null; end if;

  select decrypted_secret into strict bearer from vault.decrypted_secrets
  where name = 'research_ai_worker_token';
  return net.http_post(
    url := 'https://areetgbaaoycaanaaoxj.supabase.co/functions/v1/research-ai',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || bearer,
      'Content-Type', 'application/json',
      'x-research-health-check', check_only::text
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  );
end;
$$;
revoke all on function research_private.run_ai_worker(boolean) from public, anon, authenticated;

select cron.schedule('research-ai-replies', '11,41 * * * *', 'select research_private.run_ai_worker()');


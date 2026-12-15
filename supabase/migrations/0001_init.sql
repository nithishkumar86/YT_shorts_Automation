-- =============================================================================
-- 30 Days of Claude Code: database schema for the website
-- =============================================================================
-- How to run: Supabase dashboard -> SQL Editor -> New query -> paste this whole
-- file -> Run. It is safe to run more than once.
--
-- Who can do what:
--   * Website (publishable / anon key): READ published Shorts only, and only the
--     day number, date and status of content_plan (topics stay secret).
--   * custom_youtube_mcp (service role, server side): reads and writes
--     everything. The service role bypasses row-level security.
-- =============================================================================


-- ---------------------------------------------------------------------------
-- 1. Shared trigger function: keep updated_at current
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;


-- ---------------------------------------------------------------------------
-- 2. shorts: one row per Short
-- ---------------------------------------------------------------------------
create table if not exists public.shorts (
  id               uuid primary key default gen_random_uuid(),
  day_number       integer not null,
  publish_date     date not null,                       -- IST calendar date
  slug             text not null,
  title            text not null,
  description      text not null default '',
  template         text not null,
  script           text not null default '',
  source_url       text,
  video_url        text not null,
  thumbnail_url    text not null,
  duration_s       numeric(6, 1),
  youtube_video_id text,
  youtube_status   text not null default 'none',
  status           text not null default 'needs_review',
  accuracy         jsonb not null default '{}'::jsonb,  -- internal QA only, hidden from the website
  published_at     timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),

  constraint shorts_slug_key            unique (slug),
  constraint shorts_slug_format_chk     check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  constraint shorts_day_number_chk      check (day_number between 0 and 30),
  constraint shorts_template_chk        check (template in
    ('flow', 'quiz', 'myth_fact', 'split', 'checklist', 'keycaps', 'spotlight')),
  constraint shorts_youtube_status_chk  check (youtube_status in ('none', 'private', 'public')),
  constraint shorts_status_chk          check (status in ('published', 'needs_review')),
  constraint shorts_duration_chk        check (duration_s is null or duration_s > 0)
);

comment on table  public.shorts is 'One row per Short. The website shows only rows with status = published.';
comment on column public.shorts.publish_date is 'IST calendar date the Short belongs to.';
comment on column public.shorts.accuracy     is 'Internal QA numbers. Not readable with the publishable key.';

-- Only one PUBLISHED Short per day; a re-generated needs_review row can coexist.
create unique index if not exists shorts_one_published_per_day
  on public.shorts (day_number)
  where status = 'published';

-- Listing query used by Home and /days.
create index if not exists shorts_status_date_idx
  on public.shorts (status, publish_date desc, day_number desc);

drop trigger if exists shorts_set_updated_at on public.shorts;
create trigger shorts_set_updated_at
  before update on public.shorts
  for each row execute function public.set_updated_at();


-- ---------------------------------------------------------------------------
-- 3. content_plan: the 30 planned topics
-- ---------------------------------------------------------------------------
create table if not exists public.content_plan (
  day_number   integer primary key,
  publish_date date not null,
  topic        text,                                    -- secret: hidden from the website
  template     text,                                    -- secret: hidden from the website
  status       text not null default 'pending',
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),

  constraint content_plan_publish_date_key unique (publish_date),
  constraint content_plan_day_number_chk   check (day_number between 1 and 30),
  constraint content_plan_template_chk     check (template is null or template in
    ('flow', 'quiz', 'myth_fact', 'split', 'checklist', 'keycaps', 'spotlight')),
  constraint content_plan_status_chk       check (status in ('pending', 'in_progress', 'done', 'failed'))
);

comment on table public.content_plan is 'The 30-day plan. The website may read only day_number, publish_date and status.';

drop trigger if exists content_plan_set_updated_at on public.content_plan;
create trigger content_plan_set_updated_at
  before update on public.content_plan
  for each row execute function public.set_updated_at();


-- ---------------------------------------------------------------------------
-- 4. Row-level security
-- ---------------------------------------------------------------------------
alter table public.shorts       enable row level security;
alter table public.content_plan enable row level security;

drop policy if exists "Public can read published shorts" on public.shorts;
create policy "Public can read published shorts"
  on public.shorts
  for select
  to anon, authenticated
  using (status = 'published');

drop policy if exists "Public can read the schedule" on public.content_plan;
create policy "Public can read the schedule"
  on public.content_plan
  for select
  to anon, authenticated
  using (true);

-- No insert / update / delete policies: only the service role can write.


-- ---------------------------------------------------------------------------
-- 5. Column privileges (RLS filters rows; these grants filter columns)
-- ---------------------------------------------------------------------------
-- Start from nothing, then grant read access to the public columns only.
-- The website must therefore always select explicit columns, never '*'.
revoke all on table public.shorts       from anon, authenticated;
revoke all on table public.content_plan from anon, authenticated;

grant select (
  id, day_number, publish_date, slug, title, description, template, script,
  source_url, video_url, thumbnail_url, duration_s, youtube_video_id,
  youtube_status, status, published_at, updated_at
) on table public.shorts to anon, authenticated;

grant select (day_number, publish_date, status)
  on table public.content_plan to anon, authenticated;

-- The service role keeps full access (needed by custom_youtube_mcp).
grant all on table public.shorts       to service_role;
grant all on table public.content_plan to service_role;


-- ---------------------------------------------------------------------------
-- 6. Storage bucket "shorts" (public read)
-- ---------------------------------------------------------------------------
-- Layout: shorts/{publish_date}-{slug}/video.mp4 and .../thumbnail.png
-- A public bucket serves files at
--   https://<project>.supabase.co/storage/v1/object/public/shorts/<path>
-- without any storage.objects policy. On purpose, there is NO select policy
-- for anon on storage.objects: adding one would let anyone LIST the bucket.
-- Uploads are done by custom_youtube_mcp with the service role.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'shorts',
  'shorts',
  true,
  104857600, -- 100 MB per file
  array['video/mp4', 'image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do nothing;



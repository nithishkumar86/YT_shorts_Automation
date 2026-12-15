-- =============================================================================
-- OPTIONAL TEST ROW: Day 0 "Agentic Loop"
-- =============================================================================
-- Before running:
--   1. Supabase dashboard -> Storage -> bucket "shorts" -> create the folder
--      2026-12-15-agentic-loop and upload these two files into it:
--        video.mp4        (the approved Agentic Loop Short)
--        thumbnail.png    (its 1080x1920 thumbnail)
--   2. Replace YOUR-PROJECT-REF below (2 places) with your project ref, i.e. the
--      xxxx part of https://xxxx.supabase.co (Settings -> API -> Project URL).
--   3. Replace the placeholder description / script / source_url / duration with
--      the real ones from the approved Short, then Run.
-- Safe to run more than once (it updates the row with the same slug).
-- =============================================================================

insert into public.shorts (
  day_number, publish_date, slug, title, description, template, script,
  source_url, video_url, thumbnail_url, duration_s,
  youtube_video_id, youtube_status, status, accuracy, published_at
)
values (
  0,
  date '2026-12-15',
  'agentic-loop',
  'The agentic loop in Claude Code',
  'How Claude Code works: it gathers context, takes action, and checks its work, looping until the task is done.',
  'flow',
  'Claude Code works in a loop. First it gathers context: it reads your files and searches your code. Then it takes action: it edits files and runs commands. Then it checks its work: it runs tests and reads the output. And it repeats, until the job is done. You can step in at any point.',
  'https://code.claude.com/docs/en/overview',
  'https://YOUR-PROJECT-REF.supabase.co/storage/v1/object/public/shorts/2026-12-15-agentic-loop/video.mp4',
  'https://YOUR-PROJECT-REF.supabase.co/storage/v1/object/public/shorts/2026-12-15-agentic-loop/thumbnail.png',
  60.0,
  null,
  'none',
  'published',
  '{}'::jsonb,
  now()
)
on conflict (slug) do update set
  day_number       = excluded.day_number,
  publish_date     = excluded.publish_date,
  title            = excluded.title,
  description      = excluded.description,
  template         = excluded.template,
  script           = excluded.script,
  source_url       = excluded.source_url,
  video_url        = excluded.video_url,
  thumbnail_url    = excluded.thumbnail_url,
  duration_s       = excluded.duration_s,
  status           = excluded.status,
  published_at     = coalesce(public.shorts.published_at, excluded.published_at);


-- =============================================================================
-- Acceptance-test helpers (run one at a time, then reload the website)
-- =============================================================================

-- A. Hide it: it must disappear from Home, /days and /shorts/agentic-loop.
-- update public.shorts set status = 'needs_review' where slug = 'agentic-loop';

-- B. Show it again.
-- update public.shorts set status = 'published' where slug = 'agentic-loop';

-- C. Switch the player to the YouTube embed (use the real video id).
-- update public.shorts set youtube_video_id = 'YOUR_VIDEO_ID', youtube_status = 'public' where slug = 'agentic-loop';

-- D. Back to the MP4 player.
-- update public.shorts set youtube_status = 'none' where slug = 'agentic-loop';

-- E. Remove the test row completely.
-- delete from public.shorts where slug = 'agentic-loop';

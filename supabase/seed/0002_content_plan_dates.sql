-- =============================================================================
-- OPTIONAL: create the 30 schedule rows (Day 1 = 16 Dec 2026 ... Day 30 = 14 Jan 2027)
-- =============================================================================
-- Run after 0001_init.sql. Safe to run more than once: existing days are kept.
-- Topics and templates are left empty; the automation fills them in later.
-- The website only shows the date of upcoming days, never the topic.
-- =============================================================================

insert into public.content_plan (day_number, publish_date, status)
select
  n                                   as day_number,
  date '2026-12-16' + (n - 1)         as publish_date,
  'pending'                           as status
from generate_series(1, 30) as n
on conflict (day_number) do nothing;

-- Check:
-- select day_number, publish_date, status from public.content_plan order by day_number;

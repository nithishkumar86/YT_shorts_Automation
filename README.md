# 30 Days of Claude Code (website)

A read-only website for the daily Claude Code Shorts. The automation (through
`custom_youtube_mcp`) writes each Short into Supabase; this site reads Supabase on
every request, so a new Short shows up on the next page load, with no redeploy.

- **Stack:** Next.js 16 (App Router, Cache Components) · Tailwind CSS 4 · `@supabase/supabase-js`
- **Data:** Supabase table `shorts`, table `content_plan`, public storage bucket `shorts`
- **Hosting:** Render (Node web service, `render.yaml`)

```
Daily run ──► custom_youtube_mcp ──► Supabase (shorts, content_plan, bucket "shorts") ──► this website (read-only)
```

> **Writing Shorts:** the MCP server `custom_youtube_mcp` (Supabase Edge Function) is in
> `supabase/functions/custom-youtube-mcp/`. See its [README](supabase/functions/custom-youtube-mcp/README.md)
> for deploying it and connecting Claude Code.

## 1. Set up Supabase (once, by hand in the SQL Editor)

Run these files in order: **Supabase dashboard → SQL Editor → New query → paste → Run**.
Each file is safe to run again.

| File | What it does |
|---|---|
| `supabase/migrations/0001_init.sql` | Tables, checks, indexes, row-level security, column grants, `shorts` bucket |
| `supabase/seed/0002_content_plan_dates.sql` | *(optional)* 30 schedule rows, Day 1 = 16 Dec 2026 to Day 30 = 14 Jan 2027 |
| `supabase/seed/0003_test_day0.sql` | *(optional)* the Day 0 "Agentic Loop" test row (upload its files first, see the comments in the file) |

What the publishable (anon) key can do after `0001_init.sql`:

- **`shorts`:** read rows with `status = 'published'` only. It can read every column except `accuracy`.
- **`content_plan`:** read `day_number`, `publish_date` and `status` only. Topics stay secret.
- **Writes:** none. Only the service role (used by `custom_youtube_mcp`) can write.
- **Storage:** files in the `shorts` bucket are public by URL. The bucket cannot be listed.

> Because of the column grants, queries with the publishable key must name their
> columns. `select=*` on these tables returns a permission error, which is intended.

### What the automation must write

| Field | Rule |
|---|---|
| `status` | `published` to show it, `needs_review` to hide it |
| `template` | one of `flow, quiz, myth_fact, split, checklist, keycaps, spotlight` |
| `day_number` | 0–30. Only one `published` row per day. |
| `slug` | lowercase words joined by hyphens, e.g. `plan-mode`, and unique |
| `video_url`, `thumbnail_url` | public URLs, `https://<ref>.supabase.co/storage/v1/object/public/shorts/{publish_date}-{slug}/video.mp4` and `…/thumbnail.png` |
| `youtube_video_id` + `youtube_status = 'public'` | switches the player from the MP4 to the YouTube embed |
| `published_at` | set when it goes live (used as the video's upload date for Google) |

## 2. Run locally

```bash
npm install
cp .env.example .env.local   # fill in SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY
npm run dev                  # http://localhost:3000
```

If you leave the Supabase values empty, `npm run dev` shows **sample data**, with a
banner, so you can preview the design. Production never uses sample data.

Checks: `npm run lint` · `npm run typecheck` · `npm test` · `npm run build`

## 3. Deploy on Render

1. Push this folder to a GitHub/GitLab repo (`.env.local` is git-ignored).
2. Render dashboard → **New → Blueprint** → pick the repo. Render reads `render.yaml`.
3. When asked, enter:
   - `SUPABASE_URL`: `https://<project-ref>.supabase.co`
   - `SUPABASE_PUBLISHABLE_KEY`: the **publishable** key (never the secret key)
   - `SITE_URL`: the site address, e.g. `https://30-days-of-claude-code.onrender.com`
   - `YOUTUBE_CHANNEL_URL`: optional
4. Wait for the deploy, then open `/api/health?deep=1`. It should return `{"ok":true,"database":"up",…}`.
5. Open `/days` and check that a thumbnail loads. Thumbnails are served by `/_next/image`.

> **Set `SITE_URL` before the first build.** `robots.txt`, `/about` and the page shells are
> built ahead of time, so if you change `SITE_URL` later, run **Manual Deploy → Clear build cache & deploy**.

Notes:

- **Free plan:** the service sleeps after 15 minutes without visitors, and the next visit waits about 30–60 s while it wakes. Change `plan: free` to `starter` in `render.yaml` to keep it always on.
- **Region:** pick the region closest to your Supabase project in `render.yaml`. It is `singapore` by default.
- **Thumbnails:** the site resizes the 1080×1920 PNGs to small WebP files with `next/image`, which keeps Supabase download traffic low.
- **Video traffic:** once a Short is public on YouTube, the site plays the YouTube embed instead of the MP4, so those plays use no Supabase traffic.

## Pages and API

| URL | What |
|---|---|
| `/` | Latest Short (player, title, description, YouTube link), then the 6 before it |
| `/days` | Day 1–30 grid. Published days show a card; upcoming days show "Coming {date}". |
| `/shorts/{slug}` | Player, Day N of 30, description, script, docs source, prev/next, VideoObject JSON-LD |
| `/about` | About the series and the subscribe link |
| `/sitemap.xml`, `/robots.txt` | SEO |
| `GET /api/health` | Render health check (`?deep=1` also pings Supabase) |
| `GET /api/shorts?limit=N` | Published Shorts, newest first (max 60) |
| `GET /api/shorts/{slug}` | One published Short |
| `GET /api/days` | The 30-day schedule (dates only for upcoming days) |

> **Unknown or hidden slugs:** `/shorts/{slug}` for a missing or `needs_review` Short shows the
> "This Short isn't here" page with a `noindex` tag. In production the HTTP status is 200, not 404,
> because the page shell starts streaming before the data is read. Search engines don't index it.

## Acceptance checklist

- [ ] A new row with `status = 'published'` appears on Home and `/days` on the next reload, with no redeploy.
- [ ] A `needs_review` row never appears. Test with helper A in `0003_test_day0.sql`.
- [ ] The video plays inline on iPhone and Android, with the thumbnail as cover.
- [ ] When `youtube_video_id` is set and `youtube_status = 'public'`, the page shows the YouTube player. Test with helper C.
- [ ] The page loads fast on mobile: thumbnails are lazy-loaded and the video uses `preload="metadata"`.
- [ ] No secret key appears anywhere in the code. To check, run `grep -rE "service_role|sb_secret" src`. Only the guard in `src/lib/env.ts` should match.
- [ ] With the publishable key, `GET {SUPABASE_URL}/rest/v1/content_plan?select=topic` returns a permission error.

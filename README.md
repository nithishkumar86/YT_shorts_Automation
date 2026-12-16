# 30 Days of Claude Code (website + MCP)

A website for the daily Claude Code Shorts, plus the MCP server `custom_youtube_mcp`
(at `/api/mcp`) that Claude Code uses to store each Short in Supabase. Pages read
Supabase on every request, so a new Short shows up on the next page load, with no redeploy.

- **Stack:** Next.js 16 (App Router, Cache Components) · Tailwind CSS 4 · `@supabase/supabase-js`
- **Data:** Supabase table `shorts`, table `content_plan`, public storage bucket `shorts`
- **Hosting:** Render (Node web service, `render.yaml`)

```
Claude Code ──► /api/mcp (custom_youtube_mcp, on Render) ──► Supabase (shorts, content_plan, bucket "shorts") ──► website pages
```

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
- **Writes:** none with this key. Only the secret key, used by `/api/mcp`, can write.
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
   - `SUPABASE_PUBLISHABLE_KEY`: the **publishable** key, used by the pages
   - `SUPABASE_SECRET_KEY`: the **secret** key (`sb_secret_…`). Only `/api/mcp` uses it, to store new Shorts.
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
| `/thumbnails` | Every published day's thumbnail (9:16, full image) with a Download button; same order as `/days` |
| `/shorts/{slug}` | Player, Day N of 30, description, script, docs source, prev/next, VideoObject JSON-LD |
| `/about` | About the series and the subscribe link |
| `/sitemap.xml`, `/robots.txt` | SEO |
| `GET /api/health` | Render health check (`?deep=1` also pings Supabase) |
| `GET /api/shorts?limit=N` | Published Shorts, newest first (max 60) |
| `GET /api/shorts/{slug}` | One published Short |
| `GET /api/days` | The 30-day schedule (dates only for upcoming days) |
| `POST /api/mcp` | The MCP server `custom_youtube_mcp`; see below |

## custom_youtube_mcp (the MCP at `/api/mcp`)

Claude Code connects to it and uses it to store each finished Short. Files go to Storage (bucket `shorts`) and details go to the `shorts` table.

**No authentication.** Anyone who knows the address can call the tools.

**Connect Claude Code:**

```bash
claude mcp add --transport http custom_youtube_mcp https://yt-shorts-automation-00iw.onrender.com/api/mcp
```

For the daily cloud run or claude.ai, go to Settings → Connectors → *Add custom connector* and use the same address. On the Render free plan the first call after the site has slept can take 30–60 s; if a connection times out, just retry.

| Tool | What it does |
|---|---|
| `get_day_plan` | Today's (or a given day's) topic, template and date, and any Short already saved for it |
| `save_day_plan` | Store or update the 30 topics, or mark a day `in_progress` / `failed` |
| `create_upload_urls` | **Step 1 of publishing.** Returns 2 one-time upload links (valid 2 h) and the exact `curl` commands for `video.mp4` and `thumbnail.png` |
| `publish_short` | **Step 2 of publishing.** Checks both files arrived, then saves the Short. `status: "published"` shows it on the site; `"needs_review"` keeps it hidden. |
| `set_short_status` | Show or hide a Short |
| `set_youtube` | Save the YouTube video id. With `youtube_status: "public"` the site switches to the YouTube player. |
| `list_shorts` | List saved Shorts, including hidden ones |

Video files never pass through the chat: a 25 MB video can't be sent as a tool argument. Claude Code uploads the files straight from disk to Supabase with the `curl` commands that `create_upload_urls` returns. Each file must be under **50 MB** (Supabase Free plan limit).

**Daily flow:**
0. Wake the site first (free plan): open `/api/health`, wait about 1 minute if it's slow, and retry the MCP connection.
1. `get_day_plan` returns today's topic.
2. Make `video.mp4` and `thumbnail.png`.
3. `create_upload_urls`, then run its two `curl` commands from that folder.
4. `publish_short` with the metadata. Use `status: "needs_review"` if a quality check failed.

Code: `src/app/api/mcp/route.ts` and `src/lib/mcp/`. Tests: `tests/mcp/mcp.test.ts`.

> **Unknown or hidden slugs:** `/shorts/{slug}` for a missing or `needs_review` Short shows the
> "This Short isn't here" page with a `noindex` tag. In production the HTTP status is 200, not 404,
> because the page shell starts streaming before the data is read. Search engines don't index it.

## Acceptance checklist

- [ ] A new row with `status = 'published'` appears on Home and `/days` on the next reload, with no redeploy.
- [ ] A `needs_review` row never appears. Test with helper A in `0003_test_day0.sql`.
- [ ] The video plays inline on iPhone and Android, with the thumbnail as cover.
- [ ] When `youtube_video_id` is set and `youtube_status = 'public'`, the page shows the YouTube player. Test with helper C.
- [ ] The page loads fast on mobile: thumbnails are lazy-loaded and the video uses `preload="metadata"`.
- [ ] No key is written in the code; both keys come from env vars. `grep -rE "sb_secret_[A-Za-z0-9]" src` finds nothing.
- [ ] With the publishable key, `GET {SUPABASE_URL}/rest/v1/content_plan?select=topic` returns a permission error.

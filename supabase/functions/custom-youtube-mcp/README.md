# custom_youtube_mcp

An MCP server that runs as a **Supabase Edge Function**. Claude Code connects to it and uses it to store each finished Short:

- the files go to **Storage**, in bucket `shorts`
- the details go to the **`shorts` table**

The website only reads that data. This function is the only thing that writes it, and it uses the service-role key that Supabase gives every function automatically. No keys or secrets are needed in this repo.

**No authentication.** Anyone who knows the address can call the tools. The address is easy to guess, because the project ref appears in the website's image URLs.

## Tools

| Tool | What it does |
|---|---|
| `get_day_plan` | Today's (or a given day's) topic, template and date, and any Short already saved for it |
| `save_day_plan` | Store or update the 30 topics, or mark a day `in_progress` / `failed` |
| `create_upload_urls` | **Step 1 of publishing.** Returns 2 one-time upload links (valid 2 h) and the exact `curl` commands for `video.mp4` and `thumbnail.png` |
| `publish_short` | **Step 2 of publishing.** Checks both files arrived, then saves the Short. `status: "published"` shows it on the site; `"needs_review"` keeps it hidden. |
| `set_short_status` | Show or hide a Short |
| `set_youtube` | Save the YouTube video id. With `youtube_status: "public"` the site switches to the YouTube player. |
| `list_shorts` | List saved Shorts, including hidden ones |

Video files never pass through the chat. A tool argument is text, and a 25 MB video can't be sent that way. Claude Code uploads the files straight from disk with the `curl` commands that `create_upload_urls` returns. Each file must be under **50 MB** (Supabase Free plan limit).

## Deploy (once)

Run these from the repo folder (`D:\youtube_shorts`):

```bash
npx supabase login
npx supabase functions deploy custom-youtube-mcp --no-verify-jwt --use-api --remote=xkhqpmllxgyqobaivoox
```

The MCP address is:

```
https://xkhqpmllxgyqobaivoox.supabase.co/functions/v1/custom-youtube-mcp
```

## Connect it

**Claude Code on your computer:**

```bash
claude mcp add --transport http custom_youtube_mcp https://xkhqpmllxgyqobaivoox.supabase.co/functions/v1/custom-youtube-mcp
```

**Claude Code daily cloud run / claude.ai:** go to Settings → Connectors → *Add custom connector* and paste the same address.

The cloud environment must also be allowed to reach `xkhqpmllxgyqobaivoox.supabase.co`, because the `curl` uploads go there directly.

## Daily flow (what Claude does)

1. `get_day_plan` returns today's topic, e.g. Day 3, `keycaps`.
2. Make the video, then save `video.mp4` and `thumbnail.png` in one folder.
3. `create_upload_urls` with `publish_date` and `slug`, then run the two `curl` commands it returns from that folder.
4. `publish_short` with the title, description, script, template, duration and source URL:
   - use `status: "needs_review"` if a quality check failed
   - otherwise the Short appears on the website on the next page load
5. Optional, after uploading to YouTube: `set_youtube` with the id and `youtube_status: "public"`.

## Test

The protocol and tool logic are covered by `tests/mcp/mcp.test.ts`, which runs with `npm test` against an in-memory fake of Supabase.

To type-check the function itself: `npx deno check supabase/functions/custom-youtube-mcp/index.ts`.

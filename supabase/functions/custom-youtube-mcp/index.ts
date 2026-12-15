// custom_youtube_mcp: Supabase Edge Function that lets Claude store the daily
// Shorts (Storage + shorts table). The only writer; the website only reads.
//
// Endpoint (no authentication): https://<project-ref>.supabase.co/functions/v1/custom-youtube-mcp
//
// Deploy with JWT verification OFF so clients can connect without a Supabase token:
//   npx supabase functions deploy custom-youtube-mcp --no-verify-jwt --use-api --remote=<project-ref>

import { handleMcpHttp } from "./mcp.ts";
import { createSupabaseBackend } from "./backend.ts";
import { buildTools, SERVER_INSTRUCTIONS } from "./tools.ts";

const FUNCTION_NAME = "custom-youtube-mcp";
const DEFAULT_SITE_URL = "https://yt-shorts-automation-00iw.onrender.com";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const SITE_URL = Deno.env.get("SITE_URL") || DEFAULT_SITE_URL;

const tools =
  SUPABASE_URL && SERVICE_KEY
    ? buildTools(createSupabaseBackend(SUPABASE_URL, SERVICE_KEY), { siteUrl: SITE_URL })
    : [];

const SERVER_INFO = { name: "custom_youtube_mcp", version: "1.0.0", instructions: SERVER_INSTRUCTIONS };

/** The MCP endpoint is the function root (also accepted: /mcp). Anything else is 404. */
function isMcpPath(pathname: string): boolean {
  const parts = pathname.split("/").filter(Boolean);
  const at = parts.indexOf(FUNCTION_NAME);
  const rest = at >= 0 ? parts.slice(at + 1) : parts;
  return rest.length === 0 || (rest.length === 1 && rest[0] === "mcp");
}

Deno.serve(async (req: Request) => {
  if (tools.length === 0) {
    console.error("[mcp] SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are not available");
    return new Response("Server not configured", { status: 503 });
  }
  if (!isMcpPath(new URL(req.url).pathname)) {
    return new Response("Not found", { status: 404 });
  }
  return handleMcpHttp(req, tools, SERVER_INFO);
});

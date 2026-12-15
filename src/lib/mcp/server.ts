import "server-only";
import { getSiteUrl } from "../env";
import type { ServerInfo, ToolDefinition } from "./protocol";
import { createSupabaseBackend } from "./backend";
import { buildTools, SERVER_INSTRUCTIONS } from "./tools";

export const MCP_SERVER_INFO: ServerInfo = {
  name: "custom_youtube_mcp",
  version: "1.0.0",
  instructions: SERVER_INSTRUCTIONS,
};

let cached: { key: string; tools: ToolDefinition[] } | null = null;

/**
 * The MCP tools, wired to Supabase with the SECRET key (SUPABASE_SECRET_KEY,
 * server-side env only). Returns an error message instead when not configured.
 */
export function getMcpTools(): { tools: ToolDefinition[] } | { error: string } {
  const url = process.env.SUPABASE_URL?.trim().replace(/\/+$/, "");
  const secret = process.env.SUPABASE_SECRET_KEY?.trim();
  if (!url || !secret) {
    return { error: "SUPABASE_URL or SUPABASE_SECRET_KEY is not set on the server." };
  }
  if (secret.startsWith("sb_publishable_")) {
    return { error: "SUPABASE_SECRET_KEY holds the publishable key; it needs the secret (sb_secret_…) key." };
  }
  const id = `${url}|${secret}`;
  if (!cached || cached.key !== id) {
    cached = { key: id, tools: buildTools(createSupabaseBackend(url, secret), { siteUrl: getSiteUrl() }) };
  }
  return { tools: cached.tools };
}

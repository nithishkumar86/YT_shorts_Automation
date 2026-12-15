import { handleMcpHttp } from "@/lib/mcp/protocol";
import { getMcpTools, MCP_SERVER_INFO } from "@/lib/mcp/server";

/*
 * custom_youtube_mcp: MCP server (Streamable HTTP, stateless, JSON responses)
 * at https://<site>/api/mcp. No authentication, by the owner's choice.
 * Claude Code connects here to store each Short in Supabase.
 */

export async function POST(request: Request) {
  const setup = getMcpTools();
  if ("error" in setup) {
    console.error(`[mcp] ${setup.error}`);
    return Response.json(
      { jsonrpc: "2.0", id: null, error: { code: -32603, message: `MCP server not configured: ${setup.error}` } },
      { status: 503 },
    );
  }
  return handleMcpHttp(request, setup.tools, MCP_SERVER_INFO);
}

// No server-initiated stream and no sessions in this stateless server.
export function GET() {
  return new Response("Method Not Allowed", { status: 405, headers: { Allow: "POST" } });
}

export function DELETE() {
  return new Response("Method Not Allowed", { status: 405, headers: { Allow: "POST" } });
}

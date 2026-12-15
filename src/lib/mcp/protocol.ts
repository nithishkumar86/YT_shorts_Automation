// Minimal Model Context Protocol server over Streamable HTTP (stateless, JSON
// responses). Implements what tool-only servers need: initialize, ping,
// tools/list and tools/call. Runtime-agnostic: uses only Fetch API types.

export const SUPPORTED_PROTOCOL_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26"] as const;
const LATEST_PROTOCOL_VERSION = SUPPORTED_PROTOCOL_VERSIONS[0];

export interface ToolResult {
  content: { type: "text"; text: string }[];
  structuredContent?: Record<string, unknown>;
  isError?: boolean;
}

export interface ToolDefinition {
  name: string;
  title?: string;
  description: string;
  inputSchema: Record<string, unknown>;
  annotations?: Record<string, unknown>;
  handler: (args: Record<string, unknown>) => Promise<ToolResult>;
}

export interface ServerInfo {
  name: string;
  version: string;
  instructions?: string;
}

/** Thrown by tool handlers for problems the caller can fix (bad input, missing upload…). */
export class ToolError extends Error {}

type JsonRpcId = string | number | null;

const JSON_HEADERS = { "Content-Type": "application/json", "Cache-Control": "no-store" };

function rpcResult(id: JsonRpcId, result: unknown) {
  return { jsonrpc: "2.0", id, result };
}

function rpcError(id: JsonRpcId, code: number, message: string) {
  return { jsonrpc: "2.0", id, error: { code, message } };
}

export function textResult(data: unknown, isError = false): ToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data, null, 2);
  const result: ToolResult = { content: [{ type: "text", text }] };
  if (isError) result.isError = true;
  else if (data && typeof data === "object" && !Array.isArray(data)) {
    result.structuredContent = data as Record<string, unknown>;
  }
  return result;
}

async function handleMessage(
  msg: Record<string, unknown>,
  tools: ToolDefinition[],
  info: ServerInfo,
): Promise<object | null> {
  const id = (msg.id ?? null) as JsonRpcId;
  const isNotification = !("id" in msg);
  const method = msg.method;

  if (msg.jsonrpc !== "2.0" || typeof method !== "string") {
    return isNotification ? null : rpcError(id, -32600, "Invalid Request");
  }
  if (isNotification) return null; // notifications/initialized, cancelled, …

  const params = (msg.params ?? {}) as Record<string, unknown>;

  switch (method) {
    case "initialize": {
      const requested = params.protocolVersion;
      const protocolVersion = (SUPPORTED_PROTOCOL_VERSIONS as readonly unknown[]).includes(requested)
        ? (requested as string)
        : LATEST_PROTOCOL_VERSION;
      return rpcResult(id, {
        protocolVersion,
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: info.name, version: info.version },
        ...(info.instructions ? { instructions: info.instructions } : {}),
      });
    }
    case "ping":
      return rpcResult(id, {});
    case "tools/list":
      return rpcResult(id, {
        tools: tools.map((t) => ({
          name: t.name,
          ...(t.title ? { title: t.title } : {}),
          description: t.description,
          inputSchema: t.inputSchema,
          ...(t.annotations ? { annotations: t.annotations } : {}),
        })),
      });
    case "tools/call": {
      const name = params.name;
      const tool = tools.find((t) => t.name === name);
      if (!tool) return rpcError(id, -32602, `Unknown tool: ${String(name)}`);
      const args = params.arguments;
      if (args !== undefined && (typeof args !== "object" || args === null || Array.isArray(args))) {
        return rpcError(id, -32602, "Tool arguments must be an object");
      }
      try {
        return rpcResult(id, await tool.handler((args ?? {}) as Record<string, unknown>));
      } catch (err) {
        if (err instanceof ToolError) return rpcResult(id, textResult(`Error: ${err.message}`, true));
        console.error(`[mcp] tool ${tool.name} failed:`, err);
        const reason = err instanceof Error ? err.message : String(err);
        return rpcResult(
          id,
          textResult(
            `Error: ${tool.name} failed unexpectedly (${reason}). It is safe to retry; if it keeps failing, ` +
              "check the server logs on Render.",
            true,
          ),
        );
      }
    }
    default:
      return rpcError(id, -32601, `Method not found: ${method}`);
  }
}

/** Handle one HTTP request to the MCP endpoint (after authentication). */
export async function handleMcpHttp(
  req: Request,
  tools: ToolDefinition[],
  info: ServerInfo,
): Promise<Response> {
  if (req.method === "GET" || req.method === "DELETE") {
    // No server-initiated stream and no sessions in this stateless server.
    return new Response("Method Not Allowed", { status: 405, headers: { Allow: "POST" } });
  }
  if (req.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405, headers: { Allow: "POST" } });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json(rpcError(null, -32700, "Parse error"), { status: 400, headers: JSON_HEADERS });
  }

  if (Array.isArray(body)) {
    // JSON-RPC batch (allowed by protocol 2025-03-26).
    const replies = (
      await Promise.all(
        body.map((m) =>
          m && typeof m === "object"
            ? handleMessage(m as Record<string, unknown>, tools, info)
            : Promise.resolve(rpcError(null, -32600, "Invalid Request")),
        ),
      )
    ).filter((r): r is object => r !== null);
    if (replies.length === 0) return new Response(null, { status: 202 });
    return Response.json(replies, { headers: JSON_HEADERS });
  }

  if (!body || typeof body !== "object") {
    return Response.json(rpcError(null, -32600, "Invalid Request"), { status: 400, headers: JSON_HEADERS });
  }

  const reply = await handleMessage(body as Record<string, unknown>, tools, info);
  if (reply === null) return new Response(null, { status: 202 });
  return Response.json(reply, { headers: JSON_HEADERS });
}

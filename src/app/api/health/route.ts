import { connection, type NextRequest } from "next/server";
import { pingDatabase } from "@/lib/queries";

/**
 * Render health check: GET /api/health → 200 {"ok":true}.
 * GET /api/health?deep=1 also checks that Supabase answers (503 if not).
 */
export async function GET(request: NextRequest) {
  await connection();
  const headers = { "Cache-Control": "no-store" };

  if (request.nextUrl.searchParams.get("deep") !== "1") {
    return Response.json({ ok: true }, { headers });
  }

  try {
    const db = await pingDatabase();
    return Response.json({ ok: db.ok, database: db.ok ? "up" : "down", mode: db.mode }, {
      status: db.ok ? 200 : 503,
      headers,
    });
  } catch {
    return Response.json({ ok: false, database: "error" }, { status: 503, headers });
  }
}

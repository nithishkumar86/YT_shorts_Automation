import type { NextRequest } from "next/server";
import { getLatestShorts } from "@/lib/queries";

const CACHE = { "Cache-Control": "public, max-age=60" };

/** GET /api/shorts?limit=10 → published Shorts, newest first (read-only). */
export async function GET(request: NextRequest) {
  const raw = Number(request.nextUrl.searchParams.get("limit") ?? "30");
  const limit = Number.isFinite(raw) ? Math.min(Math.max(Math.trunc(raw), 1), 60) : 30;

  try {
    const shorts = await getLatestShorts(limit);
    return Response.json({ shorts }, { headers: CACHE });
  } catch {
    return Response.json({ error: "Could not load shorts" }, { status: 502 });
  }
}

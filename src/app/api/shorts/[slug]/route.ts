import type { NextRequest } from "next/server";
import { getShortBySlug } from "@/lib/queries";

/** GET /api/shorts/{slug} → one published Short, or 404. */
export async function GET(_request: NextRequest, ctx: RouteContext<"/api/shorts/[slug]">) {
  const { slug } = await ctx.params;
  try {
    const short = await getShortBySlug(slug);
    if (!short) return Response.json({ error: "Not found" }, { status: 404 });
    return Response.json({ short }, { headers: { "Cache-Control": "public, max-age=60" } });
  } catch {
    return Response.json({ error: "Could not load short" }, { status: 502 });
  }
}

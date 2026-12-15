import { todayIST } from "@/lib/format";
import { getSchedule } from "@/lib/queries";

/**
 * GET /api/days → the 30-day schedule. Published days include the Short;
 * upcoming days include only the day number and date (topics stay secret).
 */
export async function GET() {
  try {
    const { pilot, days } = await getSchedule();
    return Response.json(
      {
        today: todayIST(),
        pilot,
        days: days.map((d) =>
          d.kind === "published"
            ? { day: d.day, date: d.date, status: "published", short: d.short }
            : { day: d.day, date: d.date, status: "upcoming" },
        ),
      },
      { headers: { "Cache-Control": "public, max-age=60" } },
    );
  } catch {
    return Response.json({ error: "Could not load schedule" }, { status: 502 });
  }
}

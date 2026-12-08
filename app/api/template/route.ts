import { getPublicRepo } from "@/lib/data";

/**
 * Public: the active sticker layout so attendees can preview their passport before registering.
 * Contains only positions, fonts and the artwork URL; no attendee data.
 */
export async function GET() {
  try {
    const t = await getPublicRepo().getTemplate();
    return Response.json(
      { template: { ...t, id: null } },
      { headers: { "Cache-Control": "public, max-age=60, s-maxage=60, stale-while-revalidate=600" } },
    );
  } catch {
    return Response.json({ error: "Unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}

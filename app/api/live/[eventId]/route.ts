import { getLiveScreen } from "@/lib/data/catalogue-server";

/**
 * SHR-6: public live pages ask for this every 5 seconds. The short shared-cache header lets the
 * Worker answer a whole audience from one database read. Public rows only; votes appear once a round closes.
 */
export async function GET(_request: Request, { params }: RouteContext<"/api/live/[eventId]">) {
  const { eventId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(eventId)) return new Response("Not found", { status: 404 });
  const data = await getLiveScreen(eventId);
  if (!data)
    return new Response("Try again", { status: 503, headers: { "cache-control": "no-store" } });
  return Response.json(data, {
    headers: { "cache-control": "public, max-age=0, s-maxage=5, stale-while-revalidate=5" },
  });
}

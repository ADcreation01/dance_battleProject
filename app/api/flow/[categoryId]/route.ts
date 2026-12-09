import { getCatalogue, getFlow } from "@/lib/data/catalogue-server";

/** SHR-3, SHR-6: the tournament flow of a category, cached for 5 seconds like the live view. */
export async function GET(_request: Request, { params }: RouteContext<"/api/flow/[categoryId]">) {
  const { categoryId } = await params;
  const category = (await getCatalogue()).categories.find((c) => c.id === categoryId);
  if (!category) return new Response("Not found", { status: 404 });
  const flow = await getFlow(category);
  if (!flow)
    return new Response("Try again", { status: 503, headers: { "cache-control": "no-store" } });
  return Response.json(flow, {
    headers: { "cache-control": "public, max-age=0, s-maxage=5, stale-while-revalidate=5" },
  });
}

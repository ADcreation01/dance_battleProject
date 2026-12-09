// The Worker's entry point: OpenNext, with two small additions.
//
// 1. One response header corrected on pages. OpenNext marks prebuilt pages "stale-while-revalidate"
//    for a month. Browsers obey that, so after a deploy they would show the old page once, and the
//    old page asks for script files that are gone. Nothing caches in front of this Worker, so
//    browsers are told to re-check every time.
// 2. A 5 second shared cache for the public live and flow data (SHR-6). Visitors poll these routes
//    every 5 seconds; this lets one database read answer a whole audience. It is the Worker's own
//    cache and only holds responses the route marked `s-maxage=5`. If the cache is unavailable the
//    request simply goes through.
import openNext from "./.open-next/worker.js";

const SHARED = /^\/api\/(live|flow)\/[0-9a-f-]{36}$/i;

function forBrowsers(response) {
  if (!response.headers.get("cache-control")?.includes("stale-while-revalidate")) return response;
  const fresh = new Response(response.body, response);
  fresh.headers.set("cache-control", "public, max-age=0, must-revalidate");
  return fresh;
}

const worker = {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (request.method === "GET" && SHARED.test(url.pathname) && globalThis.caches?.default) {
      try {
        const key = new Request(url.origin + url.pathname, { method: "GET" });
        const hit = await caches.default.match(key);
        if (hit) return forBrowsers(hit);
        const response = await openNext.fetch(request, env, ctx);
        if (response.ok) ctx.waitUntil(caches.default.put(key, response.clone()));
        return forBrowsers(response);
      } catch {
        // Fall through to the plain path below.
      }
    }
    return forBrowsers(await openNext.fetch(request, env, ctx));
  },
};

export default worker;

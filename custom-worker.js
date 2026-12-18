// The Worker's entry point: OpenNext, with three small additions.
//
// 1. One response header corrected on pages. OpenNext marks prebuilt pages "stale-while-revalidate"
//    for a month. Browsers obey that, so after a deploy they would show the old page once, and the
//    old page asks for script files that are gone. Nothing caches in front of this Worker, so
//    browsers are told to re-check every time.
// 2. A 5 second shared cache for the public live and flow data (SHR-6), and for the pages that list
//    and show events. Visitors poll these routes
//    every 5 seconds; this lets one database read answer a whole audience. It is the Worker's own
//    cache and only holds responses the route marked `s-maxage=5`. If the cache is unavailable the
//    request simply goes through.
// 3. A timer that runs once a minute (the `crons` setting in wrangler.jsonc). It asks the app to send
//    the ticket emails that are due (PAY-2). See lib/email/scheduled.ts.
import openNext from "./.open-next/worker.js";
import { runMailFlush } from "./lib/email/scheduled.ts";

const SHARED = /^\/api\/(live|flow)\/[0-9a-f-]{36}$/i;
// The public pages that list or show events. They are the same for everyone and are rendered on
// every visit (a prebuilt copy would never show a new event), so the Worker keeps each for 5 seconds.
const PAGES = /^\/(?:|events|event\/[a-z0-9-]+|dancer|dancer\/events|dancer\/live)$/i;

function forBrowsers(response) {
  if (!response.headers.get("cache-control")?.includes("stale-while-revalidate")) return response;
  const fresh = new Response(response.body, response);
  fresh.headers.set("cache-control", "public, max-age=0, must-revalidate");
  return fresh;
}

const worker = {
  async scheduled(_controller, env, ctx) {
    try {
      const result = await runMailFlush(env, (request) => openNext.fetch(request, env, ctx));
      // 200 sent what was due, 503 means mail is not set up yet (the mails wait in the queue).
      if (result !== 200 && result !== "skipped" && result !== 503) {
        console.error(`Mail timer: the mail route answered ${result}.`);
      }
    } catch {
      console.error("Mail timer: the mail route could not be called.");
    }
  },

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
    // Whole pages only: a browser's own page requests, not the data requests Next makes while a
    // person moves around the app (those carry an `rsc` header or `_rsc` parameter).
    if (
      request.method === "GET" &&
      PAGES.test(url.pathname) &&
      !request.headers.has("rsc") &&
      !url.searchParams.has("_rsc") &&
      (request.headers.get("accept") ?? "").includes("text/html") &&
      globalThis.caches?.default
    ) {
      try {
        // The page does not depend on the query (filters are applied in the browser).
        const key = new Request(url.origin + url.pathname, {
          method: "GET",
          headers: { accept: "text/html" },
        });
        const hit = await caches.default.match(key);
        if (hit) return hit;
        const response = await openNext.fetch(request, env, ctx);
        if (response.ok && !response.headers.has("set-cookie")) {
          const page = new Response(response.body, response);
          page.headers.set("cache-control", "public, s-maxage=5, max-age=0, must-revalidate");
          ctx.waitUntil(caches.default.put(key, page.clone()));
          return page;
        }
        return forBrowsers(response);
      } catch {
        // Fall through to the plain path below.
      }
    }
    return forBrowsers(await openNext.fetch(request, env, ctx));
  },
};

export default worker;

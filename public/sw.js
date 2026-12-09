// Hand-written service worker. See docs/decisions/0001-service-worker.md.
// Pages are never cached, so one person's screen is not shown to the next person on a shared
// phone. Only the offline page and build files are kept.
const CACHE = "bk-v1";
const OFFLINE_URL = "/offline";

async function precacheOfflinePage() {
  const cache = await caches.open(CACHE);
  const response = await fetch(OFFLINE_URL, { cache: "reload" });
  if (!response.ok) throw new Error("offline page unavailable");
  const html = await response.clone().text();
  await cache.put(OFFLINE_URL, response);
  // The styles and scripts the offline page needs.
  const assets = new Set(html.match(/\/_next\/static\/[^"'\\\s)]+/g) ?? []);
  await Promise.allSettled([...assets].map((url) => cache.add(url)));
}

// No skipWaiting: a new version takes over after the app is closed, never in the middle of a battle.
self.addEventListener("install", (event) => {
  event.waitUntil(precacheOfflinePage());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k.startsWith("bk-") && k !== CACHE).map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) {
    const cache = await caches.open(CACHE);
    await cache.put(request, response.clone());
  }
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => (await caches.match(OFFLINE_URL)) ?? Response.error()),
    );
  } else if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(cacheFirst(request));
  }
});

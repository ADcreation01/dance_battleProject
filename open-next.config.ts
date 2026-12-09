import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";

// Serve prebuilt pages from static files instead of rendering them on every request, to stay
// within the free plan's CPU limit. This cache is read-only: pages that must refresh (the live
// views) need their own caching rule when they are built.
export default defineCloudflareConfig({
  incrementalCache: staticAssetsIncrementalCache,
  enableCacheInterception: true,
});

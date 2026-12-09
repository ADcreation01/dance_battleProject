import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Cloudflare's image resizing has a metered quota. Uploads are resized in the browser instead.
  images: { unoptimized: true },
  // CLAUDE.md is the project's agent guide: stop `next dev` writing its own AGENTS.md.
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default nextConfig;

// Lets `next dev` read the bindings in wrangler.jsonc.
initOpenNextCloudflareForDev();

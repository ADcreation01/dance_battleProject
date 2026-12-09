import "server-only";
import { createClient } from "@supabase/supabase-js";
import { checkHealth } from "@/lib/data/health";
import { supabaseKey, supabaseUrl } from "@/lib/supabase/env";

// Always asks the database; a cached answer would defeat the daily keep-alive ping.
export const dynamic = "force-dynamic";

/** Used by the daily GitHub keep-alive and for a quick "is it up" check. No personal data. */
export async function GET() {
  const headers = { "cache-control": "no-store" };
  if (!supabaseUrl || !supabaseKey) {
    return Response.json(
      { ok: false, reason: "The database is not set up for this app." },
      { status: 503, headers },
    );
  }
  const db = createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const health = await checkHealth(db);
  return Response.json(health, { status: health.ok ? 200 : 503, headers });
}

// Supabase for server actions and route handlers. It reads the person's login from the cookies, so
// the database still sees their own token and applies row-level security. Not the service role.
import "server-only";
import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { supabaseKey, supabaseUrl } from "./env";
import type { Database } from "./types";

export async function createSupabaseServer(): Promise<SupabaseClient<Database>> {
  if (!supabaseUrl || !supabaseKey) {
    throw new Error("Supabase is not set up: add NEXT_PUBLIC_SUPABASE_URL and the anon key.");
  }
  const store = await cookies();
  return createServerClient<Database>(supabaseUrl, supabaseKey, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) store.set(name, value, options);
        } catch {
          // Called from a Server Component, which cannot set cookies. A server action or route
          // handler refreshes them instead.
        }
      },
    },
  });
}

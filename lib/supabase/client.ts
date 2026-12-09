// The browser's Supabase client. It sends the logged-in person's token, so every read and write
// goes through row-level security. Never import a service role key into anything that uses this.
//
// The library is about 68 KB gzip, which is more than the whole judge route may weigh, so it is
// loaded on first use and not with the page. Anyone with no saved login (a visitor on a public
// page) never downloads it: `hasSavedLogin()` tells the session code to skip it.
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseKey, supabaseUrl } from "./env";
import type { Database } from "./types";

export type Db = SupabaseClient<Database>;

let loading: Promise<Db> | undefined;
const authListeners = new Set<(event: string) => void>();

/** Called when the person logs in or out, once the library has loaded. Returns a stop function. */
export function onAuthChange(listener: (event: string) => void) {
  authListeners.add(listener);
  return () => {
    authListeners.delete(listener);
  };
}

/** True when this browser holds a Supabase login cookie, so loading the library is worth it. */
export function hasSavedLogin() {
  return typeof document !== "undefined" && document.cookie.includes("-auth-token");
}

export function getSupabase(): Promise<Db> {
  if (!supabaseUrl || !supabaseKey) {
    return Promise.reject(
      new Error("Supabase is not set up: add NEXT_PUBLIC_SUPABASE_URL and the anon key."),
    );
  }
  loading ??= import("@supabase/ssr").then(({ createBrowserClient }) => {
    const client = createBrowserClient<Database>(supabaseUrl, supabaseKey);
    client.auth.onAuthStateChange((event) => authListeners.forEach((listener) => listener(event)));
    return client;
  });
  return loading;
}

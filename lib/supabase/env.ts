// Where the app finds Supabase. Both values are public (row-level security protects the data), but
// they stay out of the repo: set them in `.env.local` for development and as Cloudflare variables
// for staging and production. `pnpm exec supabase status` prints the local ones.
//
// Without them the app runs in preview mode on sample data, as before step 4.
//
// process.env.NEXT_PUBLIC_* must be written out in full so Next can put them in the browser bundle.
export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

export const hasSupabase = Boolean(supabaseUrl && supabaseKey);

/** Show the Google button only once Google is switched on in Supabase (AUTH-1). */
export const googleLogin = process.env.NEXT_PUBLIC_GOOGLE_LOGIN === "on";

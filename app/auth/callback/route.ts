// Google login (and email links) come back here with a one-time code. We swap it for a login,
// which Supabase stores in cookies, and send the person on to where they were going.
import { type NextRequest, NextResponse } from "next/server";
import { safeNext } from "@/lib/auth/access";
import { createSupabaseServer } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = safeNext(searchParams.get("next"));

  if (code) {
    const supabase = await createSupabaseServer();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}${next}`);
  }
  return NextResponse.redirect(`${origin}/login?error=link`);
}

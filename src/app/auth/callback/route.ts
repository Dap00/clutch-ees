import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Google sends the user back here with a code; swap it for a session.
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");

  if (!code) {
    console.error("[auth/callback] No code in URL. Full URL:", request.url);
    return NextResponse.redirect(`${origin}/login?error=no_code`);
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);

  if (!error) {
    return NextResponse.redirect(`${origin}/dashboard`);
  }

  console.error("[auth/callback] exchangeCodeForSession failed:", {
    message: error.message,
    status: error.status,
    name: error.name,
  });
  return NextResponse.redirect(
    `${origin}/login?error=${encodeURIComponent(error.message)}`
  );
}
